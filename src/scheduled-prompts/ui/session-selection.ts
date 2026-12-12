export interface ScheduledPromptSessionSelection {
  serverID: string
  targetSessionID: string
}

export function encodeScheduledPromptSessionKey(serverID: string, sessionID: string): string {
  return JSON.stringify([serverID, sessionID])
}

export function decodeScheduledPromptSessionKey(value: string): ScheduledPromptSessionSelection {
  try {
    const selection: unknown = JSON.parse(value)
    if (
      Array.isArray(selection) &&
      selection.length === 2 &&
      typeof selection[0] === "string" &&
      typeof selection[1] === "string"
    ) {
      return { serverID: selection[0], targetSessionID: selection[1] }
    }
  } catch {
    // Treat missing or malformed option values as an empty selection.
  }
  return { serverID: "", targetSessionID: "" }
}
