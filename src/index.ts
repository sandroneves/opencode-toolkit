import { Plugin } from "@opencode/plugin"
import { composeAsyncSetup, type AsyncSetup } from "./setup"
import { setupProviderUsage } from "./provider-usage/server"

export const serverSetups: AsyncSetup<Plugin.Context>[] = [setupProviderUsage]

export default Plugin.define({
  id: "opencode-toolkit",
  setup: composeAsyncSetup(serverSetups),
})
