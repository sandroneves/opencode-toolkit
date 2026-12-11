import { Command, Plugin, Slot } from "@opencode/plugin/gui"
import type { MountedSession } from "@opencode/plugin/gui"
import { For, Show } from "solid-js"
import { createStore } from "solid-js/store"
import { catalogs, translate } from "./i18n"
import { buildProjectMenuTargets } from "./project-menu-targets"
import { moveSession } from "./session-move"

export default Plugin.define({
  i18n: catalogs,
  setup(ctx) {
    const t = (key: Parameters<typeof translate>[1]) => translate(ctx.locale.locale(), key)

    type ProjectList = Awaited<ReturnType<typeof ctx.client.project.list>>
    type ProjectMenuState =
      | { status: "loading" }
      | { status: "error" }
      | { status: "ready"; projects: ProjectList }

    const [projectLists, setProjectLists] = createStore<Record<string, ProjectMenuState>>({})

    const moveToProject = async (session: MountedSession, directory: string) => {
      const moving = ctx.toast.show({
        variant: "loading",
        title: t("status.moving"),
        persistent: true,
      })

      try {
        await moveSession(session.server.client, session.id, directory)
        ctx.toast.show({ variant: "success", title: t("status.moved") })
      } catch {
        ctx.toast.show({ variant: "error", title: t("status.failed") })
      } finally {
        moving.dismiss()
      }
    }

    const chooseProject = async (session: MountedSession) => {
      let projects: ProjectList
      try {
        projects = await session.server.client.project.list()
      } catch {
        ctx.toast.show({ variant: "error", title: t("menu.projectsFailed") })
        return
      }

      const targets = buildProjectMenuTargets(projects, session.project?.worktree)
      if (targets.length === 0) {
        ctx.toast.show({ variant: "error", title: t("menu.noProjects") })
        return
      }

      const directory = await ctx.dialogs.select({
        title: t("menu.moveSession"),
        placeholder: t("dialog.searchProjects"),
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
        return t("menu.moveSession")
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
          <ctx.ui.Menu
            label={t("menu.sessionActions")}
            trigger={input.compact ? "icon" : "button"}
            icon="menu"
            items={[
              {
                label: t("menu.moveSession"),
                icon: "folder",
                keys: ctx.keybinds.keybind(`${ctx.id}.move-session`),
                onSelect: () => void chooseProject(input.session),
              },
            ]}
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
            label={t("menu.moveSession")}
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
                label={t("menu.loadingProjects")}
                disabled
                onSelect={() => {}}
              />
            </Show>
            <Show when={state()?.status === "error"}>
              <ctx.ui.MenuItem
                label={t("menu.projectsFailed")}
                disabled
                onSelect={() => {}}
              />
            </Show>
            <Show when={state()?.status === "ready" && targets().length === 0}>
              <ctx.ui.MenuItem
                label={t("menu.noProjects")}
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
