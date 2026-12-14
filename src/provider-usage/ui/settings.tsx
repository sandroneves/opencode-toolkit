import { For, createMemo } from "solid-js"
import type { Ui } from "@opencode/plugin/gui"
import type { AppLocaleSource } from "../format"
import { usageText } from "../format"
import { isProviderSelected, providerUsageOptions, type ProviderUsagePreferences } from "../preferences"
import type { ProviderUsageResult } from "../rpc"

export function ProviderUsageSettings(props: {
  ui: Ui
  locale: AppLocaleSource
  data: () => ProviderUsageResult | undefined
  error: () => string | undefined
  refreshing: () => boolean
  preferences: () => ProviderUsagePreferences
  setProviderSelected: (providerID: string, selected: boolean) => void
  refresh: () => void
}) {
  const providers = createMemo(() => providerUsageOptions(props.data()?.accounts ?? []))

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
    </props.ui.SettingsLayout>
  )
}
