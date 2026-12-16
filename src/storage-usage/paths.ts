import path from "node:path"

/**
 * Host storage roots, resolved the same way the existing provider-usage
 * adapters resolve the data/config dirs: an `XDG_*_HOME` env value wins,
 * otherwise the well-known fallback under the user's home. Parity with
 * `opencode debug paths` is verified in update 013 task 013-02.
 */
export interface HostRoots {
  readonly config: string
  readonly cache: string
  readonly data: string
  readonly state: string
}

export interface HostRootEnv {
  readonly XDG_CONFIG_HOME?: string | undefined
  readonly XDG_CACHE_HOME?: string | undefined
  readonly XDG_DATA_HOME?: string | undefined
  readonly XDG_STATE_HOME?: string | undefined
}

function rootFrom(envValue: string | undefined, home: string, fallback: string): string {
  const trimmed = envValue?.trim()
  return path.join(trimmed ? trimmed : path.join(home, ...fallback.split("/")), "opencode")
}

export function resolveHostRoots(env: HostRootEnv, home: string): HostRoots {
  return {
    config: rootFrom(env.XDG_CONFIG_HOME, home, ".config"),
    cache: rootFrom(env.XDG_CACHE_HOME, home, ".cache"),
    data: rootFrom(env.XDG_DATA_HOME, home, ".local/share"),
    state: rootFrom(env.XDG_STATE_HOME, home, ".local/state"),
  }
}
