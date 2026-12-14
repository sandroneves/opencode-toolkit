export interface PromptRouteVisit {
  readonly key: string
  readonly visit: object
  readonly tab?: string
}

export interface PromptDraftComposer {
  quotable(): boolean
  insert(text: string): void
  focus(): void
}

export type PromptOrigin = PromptRouteVisit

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
) {
  let cancelled = false
  return {
    routeChanged(current: PromptRouteVisit | null | undefined, activeTab?: string) {
      if (cancelled) return
      // A missing mounted screen is not proof of navigation. A different
      // mounted visit or a known active tab change is.
      const leftOrigin = current
        ? !promptOriginMatches(origin, current)
        : Boolean(origin.tab && activeTab && origin.tab !== activeTab)
      if (!leftOrigin) return
      cancelled = true
      onRouteChange()
      dismiss()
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
  return { key: session.key, visit: session.visit, tab: session.tab }
}

export function insertPromptAtOrigin(
  origin: PromptOrigin | undefined,
  current: PromptRouteVisit | null | undefined,
  composer: PromptDraftComposer | null | undefined,
  text: string,
): boolean {
  if (!promptOriginMatches(origin, current) || !composer || !composer.quotable()) return false

  composer.insert(text)
  try {
    composer.focus()
  } catch {
    // The insert already succeeded. A lost focus target must not make it
    // look like a failed insertion or encourage a duplicate retry.
  }
  return true
}
