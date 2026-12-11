import { Command, Plugin, Slot } from "@opencode/plugin/gui"
import type { MountedSession } from "@opencode/plugin/gui"
import { For, Show } from "solid-js"
import { createStore } from "solid-js/store"
import { buildProjectMenuTargets } from "./project-menu-targets"
import { moveSession } from "./session-move"

const english = {
  "menu.moveSession": "Move session to another project",
  "menu.loadingProjects": "Loading projects…",
  "menu.noProjects": "No other projects found.",
  "menu.projectsFailed": "Could not load projects. Try opening the menu again.",
  "dialog.searchProjects": "Search projects…",
  "status.moving": "Moving session…",
  "status.moved": "Session moved to the selected project.",
  "status.failed": "Could not move the session. Check the folder and try again.",
}

const portuguese = {
  "menu.moveSession": "Mover sessão para outro projeto",
  "menu.loadingProjects": "Carregando projetos…",
  "menu.noProjects": "Nenhum outro projeto encontrado.",
  "menu.projectsFailed": "Não foi possível carregar os projetos. Tente abrir o menu novamente.",
  "dialog.searchProjects": "Buscar projetos…",
  "status.moving": "Movendo sessão…",
  "status.moved": "Sessão movida para o projeto selecionado.",
  "status.failed": "Não foi possível mover a sessão. Confira a pasta e tente novamente.",
}

const spanish = {
  "menu.moveSession": "Mover la sesión a otro proyecto",
  "menu.loadingProjects": "Cargando proyectos…",
  "menu.noProjects": "No se encontraron otros proyectos.",
  "menu.projectsFailed": "No se pudieron cargar los proyectos. Intenta abrir el menú de nuevo.",
  "dialog.searchProjects": "Buscar proyectos…",
  "status.moving": "Moviendo la sesión…",
  "status.moved": "Sesión movida al proyecto seleccionado.",
  "status.failed": "No se pudo mover la sesión. Comprueba la carpeta e inténtalo de nuevo.",
}

export default Plugin.define({
  i18n: {
    en: english,
    pt: portuguese,
    "pt-BR": portuguese,
    es: spanish,
    "es-ES": spanish,
    "es-MX": spanish,
  },
  setup(ctx) {
    type ProjectList = Awaited<ReturnType<typeof ctx.client.project.list>>
    type ProjectMenuState =
      | { status: "loading" }
      | { status: "error" }
      | { status: "ready"; projects: ProjectList }

    const [projectLists, setProjectLists] = createStore<Record<string, ProjectMenuState>>({})

    const moveToProject = async (session: MountedSession, directory: string) => {
      const moving = ctx.toast.show({
        variant: "loading",
        title: ctx.t("status.moving"),
        persistent: true,
      })

      try {
        await moveSession(session.server.client, session.id, directory)
        ctx.toast.show({ variant: "success", title: ctx.t("status.moved") })
      } catch {
        ctx.toast.show({ variant: "error", title: ctx.t("status.failed") })
      } finally {
        moving.dismiss()
      }
    }

    const chooseProject = async (session: MountedSession) => {
      let projects: ProjectList
      try {
        projects = await session.server.client.project.list()
      } catch {
        ctx.toast.show({ variant: "error", title: ctx.t("menu.projectsFailed") })
        return
      }

      const targets = buildProjectMenuTargets(projects, session.project?.worktree)
      if (targets.length === 0) {
        ctx.toast.show({ variant: "error", title: ctx.t("menu.noProjects") })
        return
      }

      const directory = await ctx.dialogs.select({
        title: ctx.t("menu.moveSession"),
        placeholder: ctx.t("dialog.searchProjects"),
        options: targets.map((target) => ({
          title: target.label,
          description: target.directory,
          value: target.directory,
        })),
      })
      if (directory) await moveToProject(session, directory)
    }

    ctx.add(Command, {
      id: "move-session",
      get title() {
        return ctx.t("menu.moveSession")
      },
      get enabled() {
        return ctx.sessions.current() !== undefined
      },
      section: "session",
      bind: "mod+shift+m",
      run: () => {
        const session = ctx.sessions.current()
        if (session) void chooseProject(session)
      },
    })

    ctx.add(Slot, {
      at: "session.header",
      render: (input) => (
        <Show when={input.active}>
          <ctx.ui.IconButton
            icon="folder"
            label={ctx.t("menu.moveSession")}
            onClick={() => void chooseProject(input.session)}
          />
        </Show>
      ),
    })

    ctx.add(Slot, {
      at: "session.location.menu",
      render: (input) => {
        const state = () => projectLists[input.session.server.id]
        const targets = () => {
          const current = state()
          if (current?.status !== "ready") return []

          return buildProjectMenuTargets(
            current.projects,
            input.session.project?.worktree,
          )
        }

        return (
          <ctx.ui.MenuSub
            label={ctx.t("menu.moveSession")}
            icon="folder"
            onOpenChange={(open) => {
              if (!open) return

              const session = input.session
              setProjectLists(session.server.id, { status: "loading" })
              void session.server.client.project.list()
                .then((projects) => {
                  setProjectLists(session.server.id, { status: "ready", projects })
                })
                .catch(() => {
                  setProjectLists(session.server.id, { status: "error" })
                })
            }}
          >
            <Show when={state()?.status === "loading"}>
              <ctx.ui.MenuItem
                label={ctx.t("menu.loadingProjects")}
                disabled
                onSelect={() => {}}
              />
            </Show>
            <Show when={state()?.status === "error"}>
              <ctx.ui.MenuItem
                label={ctx.t("menu.projectsFailed")}
                disabled
                onSelect={() => {}}
              />
            </Show>
            <Show when={state()?.status === "ready" && targets().length === 0}>
              <ctx.ui.MenuItem
                label={ctx.t("menu.noProjects")}
                disabled
                onSelect={() => {}}
              />
            </Show>
            <For each={targets()}>
              {(target) => (
                <ctx.ui.MenuItem
                  label={target.label}
                  icon="folder"
                  onSelect={() => void moveToProject(input.session, target.directory)}
                />
              )}
            </For>
          </ctx.ui.MenuSub>
        )
      },
    })
  },
})
