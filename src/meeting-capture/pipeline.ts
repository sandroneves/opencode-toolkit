import { execFile, spawn } from "node:child_process"
import type { TranscriptSegment } from "./types"

/**
 * Transcription pipeline + capture supervisor (Update 015, tasks 015-10,
 * 015-13). Pure/testable seams: helper processes run through an injected
 * {@link HelperRunner}; the supervisor is a pure state machine with no
 * timers and no fs. Engine choices stay behind the configured-path seam
 * until the live spikes (015-02..015-07) pick routes.
 */

export interface HelperRunResult {
  stdout: string
  stderr: string
  exitCode: number
}

export interface TrackedChild {
  pid: number
  stop: () => Promise<void>
}

export interface HelperRunner {
  run(cmd: string, args: string[], opts?: { timeoutMs?: number }): Promise<HelperRunResult>
  spawnTracked?(cmd: string, args: string[]): TrackedChild
}

export class TranscribeError extends Error {
  readonly reason: string
  readonly code: string

  constructor(reason: string, message: string) {
    super(message)
    this.name = "TranscribeError"
    this.reason = reason
    this.code = reason
  }
}

export { TranscribeError as PipelineError }

/** Explicit timeout for helper invocations when the caller does not pin one. */
export const DEFAULT_HELPER_TIMEOUT_MS = 10 * 60_000
/** Batch STT of a long meeting gets a generous explicit ceiling. */
export const TRANSCRIBE_TIMEOUT_MS = 30 * 60_000
const CHILD_STOP_GRACE_MS = 2_000
const MAX_HELPER_OUTPUT_BYTES = 64 * 1024 * 1024

type ExecFileFn = (
  cmd: string,
  args: string[],
  options: Record<string, unknown>,
  callback: (error: unknown, stdout: unknown, stderr: unknown) => void,
) => unknown

type SpawnFn = (cmd: string, args: string[], options: Record<string, unknown>) => unknown

export interface ExecRunnerDeps {
  /** Test seam for `node:child_process.execFile`; defaults to the real one. */
  execFileFn?: ExecFileFn
  /** Test seam for `node:child_process.spawn`; defaults to the real one. */
  spawnFn?: SpawnFn
}

interface TrackedEntry {
  stop: () => Promise<void>
}

/**
 * Module-level registry of supervised helper PIDs. Every child spawned
 * through {@link createExecRunner} (tracked spawn or a running `run`) is
 * registered here so `ctx.onCleanup` can kill everything via
 * {@link killAllTracked} — no detached/orphaned helpers (plan §3 risk).
 */
const tracked = new Map<number, TrackedEntry>()

export function trackedPids(): number[] {
  return [...tracked.keys()].sort((a, b) => a - b)
}

export async function killAllTracked(): Promise<void> {
  const entries = [...tracked.values()]
  tracked.clear()
  await Promise.allSettled(entries.map((entry) => entry.stop()))
}

function registerTracked(pid: number, stop: () => Promise<void>): TrackedEntry {
  const entry: TrackedEntry = { stop }
  tracked.set(pid, entry)
  return entry
}

function unregisterTracked(pid: number, entry: TrackedEntry): void {
  if (tracked.get(pid) === entry) tracked.delete(pid)
}

function stopChild(child: unknown, pid: number, entry: TrackedEntry): Promise<void> {
  unregisterTracked(pid, entry)
  const target = child as {
    kill?: (signal?: string) => unknown
    once?: (event: string, listener: () => void) => unknown
    exitCode?: number | null
    signalCode?: unknown
  } | null
  if (!target) return Promise.resolve()
  if (target.exitCode !== null && target.exitCode !== undefined) return Promise.resolve()
  if (target.signalCode) return Promise.resolve()
  return new Promise<void>((resolve) => {
    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve()
    }
    const timer = setTimeout(finish, CHILD_STOP_GRACE_MS)
    ;(timer as unknown as { unref?: () => void }).unref?.()
    try {
      target.once?.("exit", finish)
    } catch {
      // A fake/foreign child without an event surface: kill + grace timer wins.
    }
    try {
      target.kill?.()
    } catch {
      finish()
    }
  })
}

function asText(value: unknown): string {
  if (typeof value === "string") return value
  if (Buffer.isBuffer(value)) return value.toString("utf8")
  if (value === undefined || value === null) return ""
  return String(value)
}

/**
 * Real runner: `execFile` (no shell, `windowsHide`, explicit timeout) for
 * one-shot helpers and `spawn` (windowsHide, `stdio: "ignore"`) for
 * long-lived tracked helpers. Mirrors the repo's sqlite3/provider-CLI
 * `execFile` discipline (`src/storage-usage/server.ts`,
 * `src/provider-usage/quota-adapters.ts`).
 */
export function createExecRunner(deps: ExecRunnerDeps = {}): HelperRunner {
  const execFileFn: ExecFileFn = deps.execFileFn ?? ((cmd, args, options, callback) =>
    execFile(cmd, args, options as never, callback as never))
  const spawnFn: SpawnFn = deps.spawnFn ?? ((cmd, args, options) =>
    spawn(cmd, args, options as never))

  const run: HelperRunner["run"] = (cmd, args, opts) =>
    new Promise<HelperRunResult>((resolve) => {
      const timeout = opts?.timeoutMs ?? DEFAULT_HELPER_TIMEOUT_MS
      let entry: TrackedEntry | undefined
      let pid: number | undefined
      let child: unknown
      let settled = false
      try {
        child = execFileFn(cmd, args, {
          timeout,
          windowsHide: true,
          shell: false,
          encoding: "utf8",
          maxBuffer: MAX_HELPER_OUTPUT_BYTES,
        }, (error, stdout, stderr) => {
          settled = true
          if (entry && pid !== undefined) unregisterTracked(pid, entry)
          const code = (error as { code?: unknown } | null)?.code
          resolve({
            stdout: asText(stdout),
            stderr: asText(stderr),
            exitCode: error ? (typeof code === "number" ? code : 1) : 0,
          })
        })
      } catch (invokeError) {
        resolve({
          stdout: "",
          stderr: invokeError instanceof Error ? invokeError.message : String(invokeError),
          exitCode: 1,
        })
        return
      }
      pid = (child as { pid?: unknown } | null)?.pid as number | undefined
      // A synchronous callback (test doubles) settles before registration;
      // real execFile callbacks always land after the child exists.
      if (!settled && typeof pid === "number" && pid > 0) {
        entry = registerTracked(pid, () => stopChild(child, pid!, entry!))
        const target = child as { once?: (event: string, listener: () => void) => unknown }
        try {
          target.once?.("exit", () => unregisterTracked(pid!, entry!))
        } catch {
          // Exit also unregisters via the execFile callback.
        }
      }
    })

  const spawnTracked: NonNullable<HelperRunner["spawnTracked"]> = (cmd, args) => {
    let child: unknown
    try {
      child = spawnFn(cmd, args, { windowsHide: true, shell: false, stdio: "ignore" })
    } catch (spawnError) {
      throw new TranscribeError(
        "helper-spawn-failed",
        `failed to spawn helper ${cmd}: ${spawnError instanceof Error ? spawnError.message : String(spawnError)}`,
      )
    }
    const pid = (child as { pid?: unknown } | null)?.pid
    if (typeof pid !== "number" || pid <= 0) {
      throw new TranscribeError("helper-spawn-failed", `failed to spawn helper ${cmd}: no pid`)
    }
    let entry!: TrackedEntry
    entry = registerTracked(pid, () => stopChild(child, pid, entry))
    const target = child as { once?: (event: string, listener: () => void) => unknown }
    try {
      target.once?.("exit", () => unregisterTracked(pid, entry))
    } catch {
      // stop() still unregisters.
    }
    return { pid, stop: () => entry.stop() }
  }

  return { run, spawnTracked }
}

interface RawSttEntry {
  start: number
  end: number
  text: string
  speaker?: string
}

function parseSttStdout(stdout: string): RawSttEntry[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(stdout)
  } catch {
    throw new TranscribeError("stt-invalid-json", "STT helper did not return valid JSON on stdout")
  }
  const list = Array.isArray(parsed)
    ? parsed
    : isRecord(parsed) && Array.isArray(parsed.segments)
      ? parsed.segments
      : null
  if (!list) {
    throw new TranscribeError(
      "stt-invalid-output",
      "STT helper JSON must be an array of {start,end,text} segments",
    )
  }
  const entries: RawSttEntry[] = []
  for (const item of list) {
    if (!isRecord(item)) continue
    const start = typeof item.start === "number" ? item.start : NaN
    const end = typeof item.end === "number" ? item.end : NaN
    const text = typeof item.text === "string" ? item.text.trim() : ""
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start || !text) continue
    entries.push({
      start,
      end,
      text,
      ...(typeof item.speaker === "string" && item.speaker.trim()
        ? { speaker: item.speaker.trim() }
        : {}),
    })
  }
  return entries
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
}

/**
 * Batch-transcribes one audio file through the configured STT helper seam:
 * `helper [audioPath, --model, model, --output-format, json]` (the exact
 * CLI is substituted once spike 015-06 picks faster-whisper/whisper.cpp).
 * Segments map to source `"stt-system"` with a neutral speaker; the caller
 * rewrites the microphone track (source/speaker) before attribution.
 * Never resolves with empty fake output: missing helper/model, non-zero
 * exit, and invalid JSON all throw a typed {@link TranscribeError}.
 */
export async function transcribeAudio(
  input: { audioPath: string; helperPath: string; model: string },
  runner: HelperRunner,
): Promise<TranscriptSegment[]> {
  if (!input.audioPath?.trim()) {
    throw new TranscribeError("stt-audio-missing", "no audio file to transcribe")
  }
  if (!input.helperPath?.trim()) {
    throw new TranscribeError("stt-helper-not-configured", "STT helper path is not configured")
  }
  if (!input.model?.trim()) {
    throw new TranscribeError("stt-model-not-configured", "STT model is not configured")
  }
  const result = await runner.run(
    input.helperPath,
    [input.audioPath, "--model", input.model, "--output-format", "json"],
    { timeoutMs: TRANSCRIBE_TIMEOUT_MS },
  )
  if (result.exitCode !== 0) {
    const detail = result.stderr.trim().slice(0, 500)
    throw new TranscribeError(
      "stt-helper-failed",
      `STT helper exited with code ${result.exitCode}${detail ? `: ${detail}` : ""}`,
    )
  }
  return parseSttStdout(result.stdout).map((entry) => ({
    start: entry.start,
    end: entry.end,
    text: entry.text,
    speaker: entry.speaker ?? "unknown",
    source: "stt-system",
    provisional: entry.speaker === undefined,
  }) as unknown as TranscriptSegment)
}

export type CaptureStateName = "idle" | "armed" | "recording" | "paused" | "processing"
export type CaptureStatus = CaptureStateName

export interface CaptureSupervisorDeps {
  now: () => number
  confirmCall: () => Promise<boolean>
}

export interface CaptureStateSnapshot {
  state: CaptureStateName
  /** Alias of `state` (scheduled-run naming) for contract compatibility. */
  status: CaptureStateName
  armed: boolean
  meetingId?: string
  updatedAt: number
  reason?: string
}

/**
 * Pure capture state machine (task 015-10): no timers, no fs.
 *
 * `idle -> armed -> recording <-> paused -> processing`, plus `discard`
 * from any state back to `idle`. Recording starts only from `armed` on a
 * confirmed call signal ({@link CaptureSupervisorDeps.confirmCall}).
 * End-of-call debounce is the caller's job: the watcher passes
 * `onCallSignal(false)` only after its 10-30 s debounce settles, and the
 * supervisor then finalizes `recording|paused -> processing`. Signal
 * handling for a not-armed supervisor is ignored, so a lobby flicker or a
 * stray UIA marker can never start a recording.
 */
export class CaptureSupervisor {
  private status: CaptureStateName = "idle"
  private meetingId: string | undefined
  private updatedAt: number
  private reason: string | undefined
  private confirming = false
  private readonly now: () => number
  private readonly confirmCall: () => Promise<boolean>

  constructor(deps: Partial<CaptureSupervisorDeps> = {}) {
    this.now = deps.now ?? (() => Date.now())
    this.confirmCall = deps.confirmCall ?? (async () => true)
    this.updatedAt = this.now()
  }

  private transition(next: CaptureStateName, reason?: string): CaptureStateSnapshot {
    this.status = next
    this.updatedAt = this.now()
    this.reason = reason
    return this.getState()
  }

  getState(): CaptureStateSnapshot {
    return {
      state: this.status,
      status: this.status,
      armed: this.status === "armed" || this.status === "recording" || this.status === "paused",
      ...(this.meetingId ? { meetingId: this.meetingId } : {}),
      updatedAt: this.updatedAt,
      ...(this.reason ? { reason: this.reason } : {}),
    }
  }

  arm(): CaptureStateSnapshot {
    if (this.status !== "idle") return this.getState()
    return this.transition("armed")
  }

  disarm(): CaptureStateSnapshot {
    if (this.status !== "armed") return this.getState()
    this.meetingId = undefined
    return this.transition("idle")
  }

  /**
   * Feeds a (debounced, for end-of-call) Teams call signal. Starts
   * recording only from `armed` after `confirmCall` resolves true; an
   * optional caller-supplied meeting id is buffered for the recording,
   * otherwise one is synthesized from the injected clock.
   */
  async onCallSignal(inCall: boolean, meetingId?: string): Promise<CaptureStateSnapshot> {
    if (!inCall) {
      if (this.status === "recording" || this.status === "paused") {
        return this.transition("processing", "call-ended")
      }
      return this.getState()
    }
    if (this.status !== "armed" || this.confirming) return this.getState()
    this.confirming = true
    let confirmed = false
    try {
      confirmed = await this.confirmCall()
    } catch {
      confirmed = false
    } finally {
      this.confirming = false
    }
    // State may have changed (disarm/discard) while confirmation was pending.
    if (this.status !== "armed") return this.getState()
    if (!confirmed) return this.transition("armed", "call-not-confirmed")
    this.meetingId = meetingId?.trim() ? meetingId.trim() : `capture-${this.now()}`
    return this.transition("recording")
  }

  pauseToggle(): CaptureStateSnapshot {
    if (this.status === "recording") return this.transition("paused")
    if (this.status === "paused") return this.transition("recording")
    return this.getState()
  }

  /** Manual stop: `recording|paused -> processing`; from `armed` it disarms. */
  stop(): CaptureStateSnapshot {
    if (this.status === "recording" || this.status === "paused") {
      return this.transition("processing", "stopped")
    }
    if (this.status === "armed") {
      this.meetingId = undefined
      return this.transition("idle", "stopped")
    }
    return this.getState()
  }

  /** Drops the buffered meeting id and every capture state back to `idle`. */
  discard(): CaptureStateSnapshot {
    this.meetingId = undefined
    return this.transition("idle", "discarded")
  }

  setMeetingId(meetingId: string): CaptureStateSnapshot {
    if (meetingId.trim()) this.meetingId = meetingId.trim()
    return this.getState()
  }

  /**
   * Leaves `processing` after transcription/generation settles, dropping
   * the buffered meeting id. The caller re-arms via `arm()` when capture
   * settings are armed.
   */
  finishProcessing(): CaptureStateSnapshot {
    if (this.status !== "processing") return this.getState()
    this.meetingId = undefined
    return this.transition("idle", "processing-finished")
  }
}
