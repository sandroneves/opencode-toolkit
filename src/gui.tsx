import { Command, Plugin } from "@opencode/plugin/gui"
import { moveSession } from "./session-move"

const english = {
  "command.moveSession": "Move session to another project",
  "command.moveSession.description": "Choose a project folder for this session",
  "command.group": "OpenCode Toolkit",
  "dialog.title": "Move session to another project",
  "dialog.description": "Enter the absolute path of an existing project folder.",
  "dialog.placeholder": "Absolute project folder path",
  "status.moving": "Moving session…",
  "status.moved": "Session moved to the selected project.",
  "status.failed": "Could not move the session. Check the folder and try again.",
}

const portuguese = {
  "command.moveSession": "Mover sessão para outro projeto",
  "command.moveSession.description": "Escolha uma pasta de projeto para esta sessão",
  "command.group": "OpenCode Toolkit",
  "dialog.title": "Mover sessão para outro projeto",
  "dialog.description": "Informe o caminho absoluto de uma pasta de projeto existente.",
  "dialog.placeholder": "Caminho absoluto da pasta do projeto",
  "status.moving": "Movendo sessão…",
  "status.moved": "Sessão movida para o projeto selecionado.",
  "status.failed": "Não foi possível mover a sessão. Confira a pasta e tente novamente.",
}

const spanish = {
  "command.moveSession": "Mover la sesión a otro proyecto",
  "command.moveSession.description": "Elige una carpeta de proyecto para esta sesión",
  "command.group": "OpenCode Toolkit",
  "dialog.title": "Mover la sesión a otro proyecto",
  "dialog.description": "Introduce la ruta absoluta de una carpeta de proyecto existente.",
  "dialog.placeholder": "Ruta absoluta de la carpeta del proyecto",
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
    ctx.add(Command, (): Command => ({
      id: "move-session",
      title: ctx.t("command.moveSession"),
      description: ctx.t("command.moveSession.description"),
      group: ctx.t("command.group"),
      section: "session",
      enabled: !!ctx.sessions.current(),
      run: async () => {
        const session = ctx.sessions.current()
        if (!session) return

        const targetDirectory = ctx.desktop && session.server.local
          ? (await ctx.desktop.pick({
              directory: true,
              title: ctx.t("dialog.title"),
            }))[0]
          : await ctx.dialogs.prompt({
              title: ctx.t("dialog.title"),
              description: ctx.t("dialog.description"),
              placeholder: ctx.t("dialog.placeholder"),
            })

        if (!targetDirectory) return

        const moving = ctx.toast.show({
          variant: "loading",
          title: ctx.t("status.moving"),
          persistent: true,
        })

        try {
          await moveSession(session.server.client, session.id, targetDirectory)
          ctx.toast.show({ variant: "success", title: ctx.t("status.moved") })
        } catch {
          ctx.toast.show({ variant: "error", title: ctx.t("status.failed") })
        } finally {
          moving.dismiss()
        }
      },
    }))
  },
})
