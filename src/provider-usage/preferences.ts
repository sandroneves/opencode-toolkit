import type { ProviderUsageAccount } from "./rpc"
import { selectComposerPillAccounts } from "./format"

export interface ProviderUsagePreferences {
  excludedProviderIDs: readonly string[]
}

export interface ProviderUsageOption {
  id: string
  name: string
}

function normalizeProviderID(providerID: string | undefined): string {
  return providerID?.trim().toLowerCase() ?? ""
}

export function providerUsageOptions(accounts: readonly ProviderUsageAccount[]): ProviderUsageOption[] {
  const options = new Map<string, ProviderUsageOption>()
  for (const account of accounts) {
    const id = normalizeProviderID(account.providerID)
    if (!id || options.has(id)) continue
    options.set(id, { id, name: account.providerName?.trim() || account.providerID!.trim() })
  }
  return [...options.values()]
}

export function isProviderSelected(providerID: string, preferences: ProviderUsagePreferences): boolean {
  const id = normalizeProviderID(providerID)
  if (!id) return true
  return !preferences.excludedProviderIDs.some((excluded) => normalizeProviderID(excluded) === id)
}

export function setProviderSelected(
  preferences: ProviderUsagePreferences,
  providerID: string,
  selected: boolean,
): ProviderUsagePreferences {
  const id = normalizeProviderID(providerID)
  if (!id) return preferences

  const excluded = new Set(preferences.excludedProviderIDs.map(normalizeProviderID).filter(Boolean))
  if (selected) excluded.delete(id)
  else excluded.add(id)
  return { excludedProviderIDs: [...excluded] }
}

export function selectVisiblePillAccounts(
  accounts: readonly ProviderUsageAccount[],
  preferences: ProviderUsagePreferences,
): ProviderUsageAccount[] {
  return selectComposerPillAccounts(accounts)
    .filter((account) => isProviderSelected(account.providerID ?? "", preferences))
}

export function hasExplicitlyDeselectedAllProviders(
  accounts: readonly ProviderUsageAccount[],
  preferences: ProviderUsagePreferences,
): boolean {
  const options = providerUsageOptions(accounts)
  return options.length > 0 && options.every((option) => !isProviderSelected(option.id, preferences))
}
