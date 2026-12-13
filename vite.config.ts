import { defineConfig } from "vite"
import { gui } from "@opencode/plugin/gui/vite"

export default defineConfig(({ mode }) => ({
  // Vitest needs real modules for IPC/storage codec tests, not Desktop externals.
  plugins: mode === "test" ? [] : [gui()],
}))
