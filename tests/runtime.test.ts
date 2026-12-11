import { describe, expect, it, vi } from "vitest"
import { composeAsyncSetup, composeSetup } from "../src/setup"

describe("runtime setup composition", () => {
  it("runs setups once and cleans registrations up in reverse order", () => {
    const cleanupFirst = vi.fn()
    const cleanupSecond = vi.fn()
    const first = vi.fn(() => cleanupFirst)
    const second = vi.fn(() => cleanupSecond)

    const cleanup = composeSetup([first, second])({})
    cleanup?.()

    expect(first).toHaveBeenCalledOnce()
    expect(second).toHaveBeenCalledOnce()
    expect(cleanupSecond).toHaveBeenCalledOnce()
    expect(cleanupFirst).toHaveBeenCalledOnce()
  })

  it("cleans prior registrations if a later setup fails", () => {
    const cleanup = vi.fn()
    const setup = () =>
      composeSetup([
        () => cleanup,
        () => {
          throw new Error("setup failed")
        },
      ])({})

    expect(setup).toThrow("setup failed")
    expect(cleanup).toHaveBeenCalledOnce()
  })

  it("awaits asynchronous setup and runs its cleanup", async () => {
    const cleanup = vi.fn()
    const setup = vi.fn(async () => cleanup)
    const dispose = await composeAsyncSetup([setup])({})

    await dispose()

    expect(setup).toHaveBeenCalledOnce()
    expect(cleanup).toHaveBeenCalledOnce()
  })
})
