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

const italian = {
  "menu.moveSession": "Sposta la sessione in un altro progetto",
  "menu.loadingProjects": "Caricamento dei progetti…",
  "menu.noProjects": "Nessun altro progetto trovato.",
  "menu.projectsFailed": "Impossibile caricare i progetti. Riapri il menu.",
  "dialog.searchProjects": "Cerca progetti…",
  "status.moving": "Spostamento della sessione…",
  "status.moved": "Sessione spostata nel progetto selezionato.",
  "status.failed": "Impossibile spostare la sessione. Controlla il progetto e riprova.",
}

const french = {
  "menu.moveSession": "Déplacer la session vers un autre projet",
  "menu.loadingProjects": "Chargement des projets…",
  "menu.noProjects": "Aucun autre projet trouvé.",
  "menu.projectsFailed": "Impossible de charger les projets. Rouvrez le menu.",
  "dialog.searchProjects": "Rechercher des projets…",
  "status.moving": "Déplacement de la session…",
  "status.moved": "Session déplacée vers le projet sélectionné.",
  "status.failed": "Impossible de déplacer la session. Vérifiez le projet et réessayez.",
}

const german = {
  "menu.moveSession": "Sitzung in ein anderes Projekt verschieben",
  "menu.loadingProjects": "Projekte werden geladen…",
  "menu.noProjects": "Keine weiteren Projekte gefunden.",
  "menu.projectsFailed": "Projekte konnten nicht geladen werden. Öffne das Menü erneut.",
  "dialog.searchProjects": "Projekte suchen…",
  "status.moving": "Sitzung wird verschoben…",
  "status.moved": "Sitzung wurde in das ausgewählte Projekt verschoben.",
  "status.failed": "Sitzung konnte nicht verschoben werden. Überprüfe das Projekt und versuche es erneut.",
}

const chineseSimplified = {
  "menu.moveSession": "将会话移动到另一个项目",
  "menu.loadingProjects": "正在加载项目…",
  "menu.noProjects": "未找到其他项目。",
  "menu.projectsFailed": "无法加载项目。请重新打开菜单。",
  "dialog.searchProjects": "搜索项目…",
  "status.moving": "正在移动会话…",
  "status.moved": "会话已移动到所选项目。",
  "status.failed": "无法移动会话。请检查项目后重试。",
}

const chineseTraditional = {
  "menu.moveSession": "將工作階段移至另一個專案",
  "menu.loadingProjects": "正在載入專案…",
  "menu.noProjects": "找不到其他專案。",
  "menu.projectsFailed": "無法載入專案。請重新開啟選單。",
  "dialog.searchProjects": "搜尋專案…",
  "status.moving": "正在移動工作階段…",
  "status.moved": "工作階段已移至所選專案。",
  "status.failed": "無法移動工作階段。請檢查專案後再試一次。",
}

export default Plugin.define({
  i18n: {
    en: english,
    pt: portuguese,
    "pt-BR": portuguese,
    es: spanish,
    "es-ES": spanish,
    "es-MX": spanish,
    it: italian,
    "it-IT": italian,
    fr: french,
    "fr-FR": french,
    de: german,
    "de-DE": german,
    zh: chineseSimplified,
    "zh-CN": chineseSimplified,
    "zh-Hans": chineseSimplified,
    "zh-TW": chineseTraditional,
    "zh-Hant": chineseTraditional,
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
