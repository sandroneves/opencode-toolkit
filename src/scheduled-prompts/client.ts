import { OpenCode } from "@opencode/client"

export function makeServerClient(url: string, headers: Readonly<Record<string, string>>) {
  return OpenCode.make({ baseUrl: url, headers }) as never
}
