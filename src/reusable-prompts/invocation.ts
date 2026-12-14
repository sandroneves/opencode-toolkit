export interface PromptRouteVisit {
  readonly key: string
  readonly visit: object
}

export interface PromptDraftComposer {
  quotable(): boolean
  insert(text: string): void
  focus(): void
}

export interface PromptOrigin {
  readonly key: string
  readonly visit: object
}

export interface PromptRouteMonitor {
  settleInitial(current: PromptRouteVisit | null | undefined): void
  routeChanged(current: PromptRouteVisit | null | undefined): void
}

export function promptOriginMatches(
  origin: PromptOrigin | undefined,
  current: PromptRouteVisit | null | undefined,
): boolean {
  return Boolean(origin && current && current.key === origin.key && current.visit === origin.visit)
}

export function createPromptRouteMonitor(
  origin: PromptOrigin,
  onRouteChange: () => void,
  dismiss: () => void,
): PromptRouteMonitor {
  let phase: "initial" | "watching" | "cancelled" = "initial"
  const cancel = () => {
    if (phase === "cancelled") return
    phase = "cancelled"
    onRouteChange()
    dismiss()
  }

  return {
    settleInitial(current) {
      if (phase !== "initial") return
      if (promptOriginMatches(origin, current)) phase = "watching"
      else cancel()
    },
    routeChanged(current) {
      if (phase !== "watching" || promptOriginMatches(origin, current)) return
      cancel()
    },
  }
}

export function missingPromptVariables(
  variables: readonly string[],
  values: Readonly<Record<string, string>>,
): string[] {
  return variables.filter((name) => {
    const value = values[name]
    return typeof value !== "string" || !value.trim()
  })
}

export function capturePromptOrigin(
  session: PromptRouteVisit | null | undefined,
): PromptOrigin | undefined {
  if (!session) return undefined
  return { key: session.key, visit: session.visit }
}

export function insertPromptAtOrigin(
  origin: PromptOrigin | undefined,
  current: PromptRouteVisit | null | undefined,
  composer: PromptDraftComposer | null | undefined,
  text: string,
): boolean {
  if (!promptOriginMatches(origin, current) || !composer || !composer.quotable()) return false

  composer.insert(text)
  composer.focus()
  return true
}
