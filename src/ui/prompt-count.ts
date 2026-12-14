import { createSignal } from "solid-js"

export function createPromptCount(load: () => Promise<number>) {
  const [value, setValue] = createSignal<number>()
  let requestID = 0
  let disposed = false

  return {
    value,
    async refresh() {
      if (disposed) return
      const request = ++requestID
      setValue(undefined)
      try {
        const count = await load()
        if (!disposed && request === requestID) setValue(count)
      } catch {
        if (!disposed && request === requestID) setValue(undefined)
      }
    },
    update(count: number | undefined) {
      if (disposed) return
      requestID++
      setValue(count)
    },
    dispose() {
      disposed = true
      requestID++
    },
  }
}
