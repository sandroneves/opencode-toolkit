import { For, Show, createMemo, createSignal, onMount } from "solid-js"
import type { Ui } from "@opencode/plugin/gui"
import type { AppLocaleSource } from "../format"
import { bestFirstAccountOrder, usageText } from "../format"
import { isProviderSelected, providerUsageOptions, type ProviderUsagePreferences } from "../preferences"
import type { ProviderUsageResult } from "../rpc"
import type { FailoverDestination, FailoverFallbackMode, ProviderFailoverPolicy } from "../failover-policy"
import { defaultProviderFailoverPolicy } from "../failover-policy"

export interface FailoverModelOption {
  providerID: string
  modelID: string
  label: string
}

// The host Select/dialogs embed option values in a `data-key` attribute and
// look them up with querySelector, so values must stay selector-safe: no
// quotes, brackets, or backslashes. Percent-encode each part and join with a
// literal separator that can never appear unescaped inside an encoded part.
export function encodeFailoverModelValue(model: { providerID: string; modelID: string }): string {
  const encodePart = (part: string) => encodeURIComponent(part).replaceAll("'", "%27")
  return `${encodePart(model.providerID)}|${encodePart(model.modelID)}`
}

export function decodeFailoverModelValue(value: string): FailoverDestination | undefined {
  try {
    // Legacy values were JSON arrays; accept them so nothing already on
    // screen breaks, but never emit them again.
    if (value.startsWith("[")) {
      const parsed: unknown = JSON.parse(value)
      if (!Array.isArray(parsed) || parsed.length !== 2) return undefined
      const [providerID, modelID] = parsed
      if (typeof providerID !== "string" || !providerID.trim()) return undefined
      if (typeof modelID !== "string" || !modelID.trim()) return undefined
      return { providerID: providerID.trim(), modelID: modelID.trim() }
    }
    const parts = value.split("|")
    if (parts.length !== 2) return undefined
    const providerID = decodeURIComponent(parts[0]!).trim()
    const modelID = decodeURIComponent(parts[1]!).trim()
    if (!providerID || !modelID) return undefined
    return { providerID, modelID }
  } catch {
    return undefined
  }
}

/** Returns a new set with the provider marked (or unmarked) as a pending preset choice. */
export function withPendingPresetProvider(
  current: ReadonlySet<string>,
  providerID: string,
  pending: boolean,
): ReadonlySet<string> {
  const normalized = providerID.trim().toLowerCase()
  if (!normalized || current.has(normalized) === pending) return current
  const next = new Set(current)
  if (pending) next.add(normalized)
  else next.delete(normalized)
  return next
}

export function isPendingPresetProvider(
  current: ReadonlySet<string> | undefined,
  providerID: string,
): boolean {
  return Boolean(current?.has(providerID.trim().toLowerCase()))
}

/** Keeps the first option per exact providerID + modelID pair; Ui.Select requires unique values. */
export function dedupeFailoverModelOptions(
  models: readonly FailoverModelOption[],
): FailoverModelOption[] {
  const seen = new Set<string>()
  const unique: FailoverModelOption[] = []
  for (const model of models) {
    const key = JSON.stringify([model.providerID, model.modelID])
    if (seen.has(key)) continue
    seen.add(key)
    unique.push(model)
  }
  return unique
}

const FALLBACK_MODES: readonly FailoverFallbackMode[] = ["stop", "ask", "preset"]

export function ProviderUsageSettings(props: {
  ui: Ui
  locale: AppLocaleSource
  data: () => ProviderUsageResult | undefined
  error: () => string | undefined
  refreshing: () => boolean
  preferences: () => ProviderUsagePreferences
  setProviderSelected: (providerID: string, selected: boolean) => void
  refresh: () => void
  failoverPolicies?: () => readonly ProviderFailoverPolicy[] | undefined
  failoverModels?: () => readonly FailoverModelOption[]
  onFailoverPolicyChange?: (policy: ProviderFailoverPolicy) => void
  failoverBusy?: () => boolean
  // Lifted by the GUI setup so a pending preset choice survives this page
  // being remounted (e.g. when the host opens/focuses the destination Select).
  pendingPresetProviders?: () => ReadonlySet<string>
  onPendingPresetProviderChange?: (providerID: string, pending: boolean) => void
  onFailoverModelsRequested?: () => void
}) {
  const providers = createMemo(() => providerUsageOptions(props.data()?.accounts ?? []))
  const models = createMemo(() => dedupeFailoverModelOptions(props.failoverModels?.() ?? []))
  const busy = () => props.failoverBusy?.() ?? false
  const canWrite = () => Boolean(props.onFailoverPolicyChange) && !busy()
  // A preset choice without a saved destination cannot be persisted yet.
  // The GUI owns this state across mounts; the local signal is only a
  // fallback for callers that do not lift it.
  const [localPendingPreset, setLocalPendingPreset] = createSignal<ReadonlySet<string>>(new Set())
  const pendingPreset = () => props.pendingPresetProviders?.() ?? localPendingPreset()

  const effectiveMode = (providerID: string, policy: ProviderFailoverPolicy): FailoverFallbackMode =>
    isPendingPresetProvider(pendingPreset(), providerID) ? "preset" : policy.fallbackMode

  const markPendingPreset = (providerID: string, pending: boolean) => {
    if (props.onPendingPresetProviderChange) {
      props.onPendingPresetProviderChange(providerID, pending)
    } else {
      setLocalPendingPreset((current) => withPendingPresetProvider(current, providerID, pending))
    }
  }

  // Load the model catalog on mount, never during render: a render-time
  // load can update signals while the host is opening the Select and
  // remount this page, which previously dropped the pending preset row.
  onMount(() => props.onFailoverModelsRequested?.())

  const policyFor = (providerID: string): ProviderFailoverPolicy => {
    const found = props.failoverPolicies?.()?.find(
      (policy) => policy.providerID.trim().toLowerCase() === providerID.toLowerCase(),
    )
    return found ?? defaultProviderFailoverPolicy(providerID)
  }

  const writePolicy = (policy: ProviderFailoverPolicy) => {
    props.onFailoverPolicyChange?.(policy)
  }

  const setFallbackMode = (providerID: string, fallbackMode: FailoverFallbackMode) => {
    const policy = policyFor(providerID)
    if (fallbackMode === "preset" && !policy.destination) {
      markPendingPreset(providerID, true)
      props.onFailoverModelsRequested?.()
      return
    }
    markPendingPreset(providerID, false)
    writePolicy({ ...policy, version: 1, providerID, fallbackMode })
  }

  const setDestination = (providerID: string, value: string) => {
    const destination = decodeFailoverModelValue(value)
    if (!destination) return
    const policy = policyFor(providerID)
    markPendingPreset(providerID, false)
    writePolicy({ ...policy, version: 1, providerID, fallbackMode: "preset", destination })
  }

  const setAccountSwitchEnabled = (providerID: string, accountSwitchEnabled: boolean) => {
    const policy = policyFor(providerID)
    writePolicy({
      ...policy,
      version: 1,
      providerID,
      accountSwitchEnabled,
      // Enabling captures the current best-first account order for this provider;
      // disabling keeps the previously saved order untouched.
      accountOrder: accountSwitchEnabled
        ? bestFirstAccountOrder(props.data()?.accounts ?? [], providerID)
        : policy.accountOrder,
    })
  }

  const setPauseScheduledPrompts = (providerID: string, pauseScheduledPrompts: boolean) => {
    const policy = policyFor(providerID)
    writePolicy({ ...policy, version: 1, providerID, pauseScheduledPrompts })
  }

  const fallbackLabel = (mode: FailoverFallbackMode): string =>
    mode === "ask"
      ? usageText(props.locale, "Perguntar qual modelo usar")
      : mode === "preset"
        ? usageText(props.locale, "Usar modelo predefinido")
        : usageText(props.locale, "Parar")

  const destinationAvailable = (policy: ProviderFailoverPolicy): boolean =>
    Boolean(policy.destination) && models().some(
      (model) => model.providerID === policy.destination!.providerID && model.modelID === policy.destination!.modelID,
    )

  const status = () => {
    if (!props.data() && props.refreshing()) {
      return <span role="status">{usageText(props.locale, "Carregando provedores…")}</span>
    }
    if (!props.data() && props.error()) {
      return (
        <div role="alert">
          <span>{usageText(props.locale, "Não foi possível carregar provedores")}</span>
          <props.ui.Button size="small" variant="neutral" icon="refresh" onClick={props.refresh}>
            {usageText(props.locale, "Tentar novamente")}
          </props.ui.Button>
        </div>
      )
    }
    if (!props.data()) {
      return <span role="status">{usageText(props.locale, "Carregando provedores…")}</span>
    }
    if (props.error()) {
      return <span role="status">{usageText(props.locale, "Falha ao atualizar provedores. Exibindo os últimos dados válidos.")}</span>
    }
    if (providers().length === 0) {
      return <span role="status">{usageText(props.locale, "Nenhum provedor com cotas disponível")}</span>
    }
  }

  return (
    <props.ui.SettingsLayout
      title="Toolkit"
      description={usageText(props.locale, "Escolha os provedores exibidos no resumo do compositor.")}
    >
      <props.ui.SettingsSection title={usageText(props.locale, "Resumo do compositor")} footer={status()}>
        <For each={providers()}>
          {(provider) => (
            <props.ui.SettingsRow title={provider.name}>
              <props.ui.Switch
                label={usageText(props.locale, "Mostrar {provider} na pílula", { provider: provider.name })}
                hideLabel
                checked={isProviderSelected(provider.id, props.preferences())}
                onChange={(selected) => props.setProviderSelected(provider.id, selected)}
              />
            </props.ui.SettingsRow>
          )}
        </For>
      </props.ui.SettingsSection>

      <Show when={providers().length > 0}>
        <props.ui.SettingsSection title={usageText(props.locale, "Quando a cota acaba")}>
          <For each={providers()}>
            {(provider) => {
              const policy = () => policyFor(provider.id)
              const accountSwitchTitle = () =>
                usageText(props.locale, "Trocar de conta automaticamente para {provider}", { provider: provider.name })
              const fallbackTitle = () =>
                usageText(props.locale, "Ao atingir o limite de {provider}", { provider: provider.name })
              const destinationTitle = () =>
                usageText(props.locale, "Modelo de destino para {provider}", { provider: provider.name })
              const pauseTitle = () =>
                usageText(props.locale, "Pausar prompts agendados de {provider}", { provider: provider.name })
              const destinationDescription = () => {
                if (models().length === 0) {
                  return usageText(props.locale, "Nenhum modelo de chat disponível para selecionar.")
                }
                if (policy().destination && !destinationAvailable(policy())) {
                  return usageText(props.locale, "O modelo predefinido não está disponível no catálogo atual.")
                }
                return usageText(props.locale, "Aplicado somente após sua confirmação; vale para os próximos prompts desta sessão.")
              }
              return (
                <>
                  <props.ui.SettingsRow
                    title={accountSwitchTitle()}
                    description={usageText(props.locale, "Quando ativada, a próxima conta com cota confirmada passa a ser a conta ativa para pedidos futuros; pode afetar outras sessões que usam a mesma integração. O trabalho em andamento não é reenviado.")}
                  >
                    <props.ui.Switch
                      label={accountSwitchTitle()}
                      hideLabel
                      checked={policy().accountSwitchEnabled}
                      disabled={!canWrite()}
                      onChange={(selected) => setAccountSwitchEnabled(provider.id, selected)}
                    />
                  </props.ui.SettingsRow>
                  <props.ui.SettingsRow
                    title={fallbackTitle()}
                    description={usageText(props.locale, "O que acontece quando a cota deste provedor acaba.")}
                  >
                    <props.ui.Select
                      label={fallbackTitle()}
                      value={effectiveMode(provider.id, policy())}
                      disabled={!canWrite()}
                      options={FALLBACK_MODES.map((mode) => ({ value: mode, label: fallbackLabel(mode) }))}
                      onChange={(mode: FailoverFallbackMode) => setFallbackMode(provider.id, mode)}
                    />
                  </props.ui.SettingsRow>
                  <Show when={effectiveMode(provider.id, policy()) === "preset"}>
                    <props.ui.SettingsRow title={destinationTitle()} description={destinationDescription()}>
                      <props.ui.Select
                        label={destinationTitle()}
                        value={policy().destination ? encodeFailoverModelValue(policy().destination!) : undefined}
                        placeholder={usageText(props.locale, "Escolha um modelo…")}
                        disabled={!canWrite() || models().length === 0}
                        options={models().map((model) => ({
                          value: encodeFailoverModelValue(model),
                          label: model.label,
                        }))}
                        onChange={(value: string) => setDestination(provider.id, value)}
                      />
                    </props.ui.SettingsRow>
                  </Show>
                  <props.ui.SettingsRow
                    title={pauseTitle()}
                    description={usageText(props.locale, "Quando ativada, os prompts vencidos são verificados antes do envio; se nenhuma conta puder ser preparada, a tarefa é pausada com o motivo e pode ser retomada manualmente. Sem prova de atribuição à cota, nada é pausado.")}
                  >
                    <props.ui.Switch
                      label={pauseTitle()}
                      hideLabel
                      checked={policy().pauseScheduledPrompts}
                      disabled={!canWrite()}
                      onChange={(selected) => setPauseScheduledPrompts(provider.id, selected)}
                    />
                  </props.ui.SettingsRow>
                </>
              )
            }}
          </For>
        </props.ui.SettingsSection>
      </Show>
    </props.ui.SettingsLayout>
  )
}
