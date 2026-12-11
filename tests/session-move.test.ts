import { describe, expect, it, vi } from "vitest"
import { moveSession } from "../src/session-move"

describe("moveSession", () => {
  it("moves the specified session to the selected directory", async () => {
    const move = vi.fn().mockResolvedValue(undefined)

    await moveSession(
      { session: { move } } as never,
      "ses_test",
      "C:\\work\\project",
    )

    expect(move).toHaveBeenCalledWith({
      sessionID: "ses_test",
      directory: "C:\\work\\project",
    })
  })

  it("propagates server errors to the caller", async () => {
    const failure = new Error("Move failed")
    const move = vi.fn().mockRejectedValue(failure)

    await expect(
      moveSession({ session: { move } } as never, "ses_test", "/work/project"),
    ).rejects.toBe(failure)
  })
})
