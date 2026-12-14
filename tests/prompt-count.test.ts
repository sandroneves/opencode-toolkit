import { createRoot } from "solid-js"
import { describe, expect, it } from "vitest"
import { createPromptCount } from "../src/ui/prompt-count"

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe("prompt count state", () => {
  it("keeps a signal-backed count hidden while loading and accepts only the newest refresh", async () => {
    const older = deferred<number>()
    const newest = deferred<number>()
    const failed = deferred<number>()
    const loads = [older, newest, failed]
    const [count, dispose] = createRoot((dispose) => {
      const count = createPromptCount(() => loads.shift()!.promise)
      return [count, dispose] as const
    })

    expect(count.value()).toBeUndefined()
    const oldRefresh = count.refresh()
    expect(count.value()).toBeUndefined()
    const newRefresh = count.refresh()
    expect(count.value()).toBeUndefined()

    newest.resolve(2)
    await newRefresh
    expect(count.value()).toBe(2)
    older.resolve(1)
    await oldRefresh
    expect(count.value()).toBe(2)

    const failedRefresh = count.refresh()
    expect(count.value()).toBeUndefined()
    failed.reject(new Error("list failed"))
    await failedRefresh
    expect(count.value()).toBeUndefined()

    count.dispose()
    dispose()
  })

  it("prevents pending or later work from updating after cleanup", async () => {
    const pending = deferred<number>()
    let loads = 0
    const [count, dispose] = createRoot((dispose) => [
      createPromptCount(() => {
        loads++
        return pending.promise
      }),
      dispose,
    ] as const)

    const refresh = count.refresh()
    count.dispose()
    pending.resolve(4)
    await refresh
    expect(count.value()).toBeUndefined()
    await count.refresh()
    expect(loads).toBe(1)
    expect(count.value()).toBeUndefined()

    dispose()
  })

  it("does not let an older lookup overwrite a newer panel snapshot", async () => {
    const pending = deferred<number>()
    const [count, dispose] = createRoot((dispose) => [
      createPromptCount(() => pending.promise),
      dispose,
    ] as const)

    const refresh = count.refresh()
    count.update(3)
    pending.resolve(1)
    await refresh
    expect(count.value()).toBe(3)

    count.dispose()
    dispose()
  })
})
