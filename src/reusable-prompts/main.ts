import type { MainContext } from "@opencode/plugin/gui/main"
import path from "node:path"
import { ReusablePrompts } from "./contract"
import { createPromptStore } from "./store"

export function reusablePromptsDirectory(userData: string): string {
  if (!userData || !path.isAbsolute(userData)) throw new TypeError("The app userData path must be absolute.")
  return path.join(userData, "opencode-toolkit", "prompts")
}

export async function reusablePromptsMain(ctx: MainContext): Promise<(() => void) | void> {
  if (ctx.signal.aborted) return
  const { app } = await import("electron")
  if (ctx.signal.aborted) return

  const userData = app.getPath("userData")
  const store = createPromptStore({
    root: reusablePromptsDirectory(userData),
    boundary: userData,
  })
  const provider = ctx.provide(ReusablePrompts, {
    list: () => store.list(),
    create: (draft) => store.create(draft),
    update: (input) => store.update(input),
    recordUse: (input) => store.recordUse(input),
    delete: (input) => store.delete(input),
  })
  return () => provider.dispose()
}
