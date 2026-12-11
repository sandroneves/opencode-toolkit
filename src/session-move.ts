import type { OpenCodeClient } from "@opencode/client"

export function moveSession(
  client: OpenCodeClient,
  sessionID: string,
  directory: string,
): Promise<void> {
  return client.session.move({ sessionID, directory })
}
