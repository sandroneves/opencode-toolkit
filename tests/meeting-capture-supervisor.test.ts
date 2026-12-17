import { EventEmitter } from "node:events"
import { afterEach, describe, expect, it, vi } from "vitest"
import {
  CaptureSupervisor,
  TranscribeError,
  createExecRunner,
  killAllTracked,
  trackedPids,
  transcribeAudio,
  type HelperRunner,
} from "../src/meeting-capture/pipeline"

function makeSupervisor(confirmCall: () => Promise<boolean> = async () => true) {
  let tick = 1_000
  return new CaptureSupervisor({
    now: () => tick++,
    confirmCall,
  })
}

describe("CaptureSupervisor state machine", () => {
  it("ignores a call signal when not armed and never asks to confirm", async () => {
    const confirmCall = vi.fn(async () => true)
    const supervisor = makeSupervisor(confirmCall)
    const state = await supervisor.onCallSignal(true)
    expect(state.state).toBe("idle")
    expect(confirmCall).not.toHaveBeenCalled()
  })

  it("moves armed -> recording only on a confirmed signal, buffering the meeting id", async () => {
    const confirmCall = vi.fn(async () => true)
    const supervisor = makeSupervisor(confirmCall)
    expect(supervisor.arm().state).toBe("armed")
    const state = await supervisor.onCallSignal(true, "meeting-1")
    expect(state.state).toBe("recording")
    expect(state.meetingId).toBe("meeting-1")
    expect(state.armed).toBe(true)
    expect(confirmCall).toHaveBeenCalledTimes(1)
  })

  it("stays armed when the call is not confirmed", async () => {
    const supervisor = makeSupervisor(async () => false)
    supervisor.arm()
    const state = await supervisor.onCallSignal(true)
    expect(state.state).toBe("armed")
    expect(state.meetingId).toBeUndefined()
    expect(state.reason).toBe("call-not-confirmed")
  })

  it("toggles pause and resume while recording", async () => {
    const supervisor = makeSupervisor()
    supervisor.arm()
    await supervisor.onCallSignal(true, "meeting-1")
    expect(supervisor.pauseToggle().state).toBe("paused")
    expect(supervisor.pauseToggle().state).toBe("recording")
  })

  it("ignores pauseToggle outside recording/paused", () => {
    const supervisor = makeSupervisor()
    supervisor.arm()
    expect(supervisor.pauseToggle().state).toBe("armed")
  })

  it("moves recording -> processing on stop and keeps the meeting id", async () => {
    const supervisor = makeSupervisor()
    supervisor.arm()
    await supervisor.onCallSignal(true, "meeting-9")
    const state = supervisor.stop()
    expect(state.state).toBe("processing")
    expect(state.meetingId).toBe("meeting-9")
    expect(supervisor.finishProcessing().state).toBe("idle")
    expect(supervisor.finishProcessing().meetingId).toBeUndefined()
  })

  it("finalizes to processing on a (caller-debounced) end-of-call signal", async () => {
    const supervisor = makeSupervisor()
    supervisor.arm()
    await supervisor.onCallSignal(true, "meeting-2")
    const state = await supervisor.onCallSignal(false)
    expect(state.state).toBe("processing")
    expect(state.meetingId).toBe("meeting-2")
  })

  it("discard returns to idle and drops the buffered meeting id from any state", async () => {
    const supervisor = makeSupervisor()
    supervisor.arm()
    await supervisor.onCallSignal(true, "meeting-3")
    supervisor.pauseToggle()
    const state = supervisor.discard()
    expect(state.state).toBe("idle")
    expect(state.meetingId).toBeUndefined()
    expect(state.armed).toBe(false)
  })

  it("disarm only applies while armed, after which signals are ignored again", async () => {
    const confirmCall = vi.fn(async () => true)
    const supervisor = makeSupervisor(confirmCall)
    supervisor.arm()
    expect(supervisor.disarm().state).toBe("idle")
    expect((await supervisor.onCallSignal(true)).state).toBe("idle")
    expect(confirmCall).not.toHaveBeenCalled()
  })

  it("stamps updatedAt from the injected clock", () => {
    const supervisor = new CaptureSupervisor({ now: () => 4242, confirmCall: async () => true })
    expect(supervisor.getState().updatedAt).toBe(4242)
    expect(supervisor.arm().updatedAt).toBe(4242)
  })
})

describe("transcribeAudio with a mocked runner", () => {
  it("invokes the configured helper seam and maps segments as stt-system", async () => {
    const run = vi.fn(async () => ({
      stdout: JSON.stringify([
        { start: 0, end: 1.5, text: "  olá  " },
        { start: 2, end: 3.25, text: "mundo", speaker: "Ana" },
        { start: "bad", end: 4, text: "skipped" },
      ]),
      stderr: "",
      exitCode: 0,
    }))
    const runner: HelperRunner = { run }
    const segments = await transcribeAudio(
      { audioPath: "/audio/system.wav", helperPath: "/helpers/stt", model: "large-v3" },
      runner,
    )
    expect(run).toHaveBeenCalledWith(
      "/helpers/stt",
      ["/audio/system.wav", "--model", "large-v3", "--output-format", "json"],
      expect.objectContaining({ timeoutMs: expect.any(Number) }),
    )
    expect(segments).toHaveLength(2)
    expect(segments[0]).toMatchObject({ start: 0, end: 1.5, text: "olá", source: "stt-system" })
    expect(segments[1]).toMatchObject({ start: 2, end: 3.25, text: "mundo", speaker: "Ana", source: "stt-system" })
  })

  it("throws a typed error when the helper returns invalid JSON", async () => {
    const runner: HelperRunner = {
      run: async () => ({ stdout: "not json at all", stderr: "", exitCode: 0 }),
    }
    await expect(
      transcribeAudio({ audioPath: "/a.wav", helperPath: "/h/stt", model: "m" }, runner),
    ).rejects.toMatchObject({ name: "TranscribeError", reason: "stt-invalid-json" })
    await expect(
      transcribeAudio({ audioPath: "/a.wav", helperPath: "/h/stt", model: "m" }, runner),
    ).rejects.toBeInstanceOf(TranscribeError)
  })

  it("throws a typed error on a non-array JSON payload", async () => {
    const runner: HelperRunner = {
      run: async () => ({ stdout: JSON.stringify({ nope: true }), stderr: "", exitCode: 0 }),
    }
    await expect(
      transcribeAudio({ audioPath: "/a.wav", helperPath: "/h/stt", model: "m" }, runner),
    ).rejects.toMatchObject({ reason: "stt-invalid-output" })
  })

  it("throws a typed error carrying stderr when the helper exits non-zero", async () => {
    const runner: HelperRunner = {
      run: async () => ({ stdout: "", stderr: "model file missing", exitCode: 2 }),
    }
    await expect(
      transcribeAudio({ audioPath: "/a.wav", helperPath: "/h/stt", model: "m" }, runner),
    ).rejects.toThrow(/model file missing/)
    await expect(
      transcribeAudio({ audioPath: "/a.wav", helperPath: "/h/stt", model: "m" }, runner),
    ).rejects.toMatchObject({ reason: "stt-helper-failed" })
  })

  it("refuses to run without a configured helper or model", async () => {
    const runner: HelperRunner = { run: vi.fn(async () => ({ stdout: "[]", stderr: "", exitCode: 0 })) }
    await expect(
      transcribeAudio({ audioPath: "/a.wav", helperPath: "", model: "m" }, runner),
    ).rejects.toMatchObject({ reason: "stt-helper-not-configured" })
    await expect(
      transcribeAudio({ audioPath: "/a.wav", helperPath: "/h", model: "" }, runner),
    ).rejects.toMatchObject({ reason: "stt-model-not-configured" })
    expect(runner.run).not.toHaveBeenCalled()
  })
})

describe("exec runner tracked PID registry (mock spawn seam)", () => {
  afterEach(async () => {
    await killAllTracked()
    expect(trackedPids()).toEqual([])
  })

  function fakeChild(pid: number) {
    const child = Object.assign(new EventEmitter(), {
      pid,
      kill: vi.fn(() => {
        child.emit("exit", 0, null)
        return true
      }),
    })
    return child
  }

  it("registers spawnTracked pids and stop() kills and unregisters the child", async () => {
    const child = fakeChild(4242)
    const spawnFn = vi.fn(() => child)
    const runner = createExecRunner({
      spawnFn: spawnFn as never,
      execFileFn: vi.fn() as never,
    })
    const handle = runner.spawnTracked!("/helpers/recorder", ["--track", "system"])
    expect(handle.pid).toBe(4242)
    expect(trackedPids()).toEqual([4242])
    expect(spawnFn).toHaveBeenCalledWith(
      "/helpers/recorder",
      ["--track", "system"],
      expect.objectContaining({ windowsHide: true, shell: false }),
    )
    await handle.stop()
    expect(child.kill).toHaveBeenCalledTimes(1)
    expect(trackedPids()).toEqual([])
  })

  it("killAllTracked stops every tracked child and empties the registry", async () => {
    const children = [fakeChild(101), fakeChild(202)]
    let index = 0
    const runner = createExecRunner({
      spawnFn: vi.fn(() => children[index++]) as never,
      execFileFn: vi.fn() as never,
    })
    runner.spawnTracked!("/helpers/a", [])
    runner.spawnTracked!("/helpers/b", [])
    expect(trackedPids()).toEqual([101, 202])
    await killAllTracked()
    expect(children[0].kill).toHaveBeenCalledTimes(1)
    expect(children[1].kill).toHaveBeenCalledTimes(1)
    expect(trackedPids()).toEqual([])
  })

  it("killAllTracked on an empty registry resolves cleanly", async () => {
    await expect(killAllTracked()).resolves.toBeUndefined()
    expect(trackedPids()).toEqual([])
  })

  it("run() uses execFile with windowsHide and an explicit timeout", async () => {
    const execFileFn = vi.fn((cmd: string, args: string[], opts: any, cb: any) => {
      cb(null, "hello stdout", "hello stderr")
      return Object.assign(new EventEmitter(), { pid: 777, kill: vi.fn() })
    })
    const runner = createExecRunner({ execFileFn: execFileFn as never, spawnFn: vi.fn() as never })
    const result = await runner.run("/helpers/stt", ["--version"], { timeoutMs: 1234 })
    expect(result).toEqual({ stdout: "hello stdout", stderr: "hello stderr", exitCode: 0 })
    expect(execFileFn).toHaveBeenCalledWith(
      "/helpers/stt",
      ["--version"],
      expect.objectContaining({ windowsHide: true, shell: false, timeout: 1234 }),
      expect.any(Function),
    )
    expect(trackedPids()).toEqual([])
  })
})
