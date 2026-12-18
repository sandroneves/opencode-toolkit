import { For, Show, createEffect, createSignal, type JSX } from "solid-js"
import type { CaptureSettingsView, HelperHealthView, SettingsProps } from "./types"

/**
 * Presentational Toolkit Settings section for meeting capture (Update 015,
 * task 015-17). All data arrives via props; user intent leaves via callbacks.
 * Legacy Solid presentation module; the current native GUI uses its own
 * implementation under `gui/` and does not compose this component.
 *
 * Why native controls: the fixed presentational props carry no host `ui`
 * object, so `ctx.ui` controls (Button/TextInput/Select/Switch) cannot be
 * obtained here. Semantic native buttons/inputs/selects with associated
 * labels are used instead; swapping to host controls requires extending
 * the props with `ui: Ui` at integration time (see DESIGN.md §3.4/§4).
 * Prompt-reference pickers use a native `<select>` for the same reason —
 * justified exception, to be recorded in DESIGN.md at integration.
 */

// Visible state copy (pt-BR data labels until i18n wiring lands).
const STATE_LABELS: Record<CaptureSettingsView["state"], string> = {
  idle: "Em espera",
  armed: "Armado — aguardando chamada",
  recording: "Gravando",
  processing: "Processando",
}

const STATE_DOT_TOKENS: Record<CaptureSettingsView["state"], string> = {
  idle: "var(--v2-text-text-faint)",
  armed: "var(--v2-state-fg-warning)",
  recording: "var(--v2-state-fg-danger)",
  processing: "var(--v2-text-text-accent)",
}

const sectionStyle: JSX.CSSProperties = {
  display: "flex",
  "flex-direction": "column",
  gap: "24px",
  padding: "16px",
  color: "var(--v2-text-text-base)",
}

const settingsGroupStyle: JSX.CSSProperties = {
  display: "flex",
  "flex-direction": "column",
  gap: "12px",
  border: "1px solid var(--v2-border-border-muted)",
  "border-radius": "8px",
  "background-color": "var(--v2-background-bg-layer-01)",
  padding: "12px",
}

const settingsHeadingStyle: JSX.CSSProperties = { margin: "0", "font-weight": "600" }

const fieldStyle: JSX.CSSProperties = {
  display: "flex",
  "flex-direction": "column",
  gap: "4px",
  "min-width": "0",
}

const inputStyle: JSX.CSSProperties = {
  "min-width": "0",
  width: "100%",
  padding: "6px 8px",
  border: "1px solid var(--v2-border-border-muted)",
  "border-radius": "8px",
  "background-color": "var(--v2-background-bg-layer-01)",
  color: "var(--v2-text-text-base)",
  font: "inherit",
}

const buttonStyle: JSX.CSSProperties = {
  padding: "6px 12px",
  border: "1px solid var(--v2-border-border-strong)",
  "border-radius": "8px",
  "background-color": "var(--v2-background-bg-layer-02)",
  color: "var(--v2-text-text-base)",
  font: "inherit",
  cursor: "pointer",
}

const mutedStyle: JSX.CSSProperties = { color: "var(--v2-text-text-muted)" }

export function MeetingCaptureSettings(props: SettingsProps) {
  const busy = () => props.loading ?? false
  const isRecording = () => props.settings.state === "recording"
  const isProcessing = () => props.settings.state === "processing"

  // --- Draft state -----------------------------------------------------------
  // Initialized from props (TaskEditor precedent in scheduled-prompts) and
  // re-synced only when the parent pushes a genuinely new settings value,
  // so async loads land without clobbering in-progress edits.
  const [audioPath, setAudioPath] = createSignal(props.settings.helperPaths.audio)
  const [sttPath, setSttPath] = createSignal(props.settings.helperPaths.stt)
  const [sttModel, setSttModel] = createSignal(props.settings.sttModel)
  const [retentionDays, setRetentionDays] = createSignal(String(props.settings.retentionDays))
  const [dailyRef, setDailyRef] = createSignal(props.settings.promptRefs.daily)
  const [minutesRef, setMinutesRef] = createSignal(props.settings.promptRefs.minutes)
  const [processDetailRef, setProcessDetailRef] = createSignal(props.settings.promptRefs.processDetail)

  let lastSyncedSettings = JSON.stringify(props.settings)
  createEffect(() => {
    const next = props.settings
    const key = JSON.stringify(next)
    if (key === lastSyncedSettings) return
    lastSyncedSettings = key
    setAudioPath(next.helperPaths.audio)
    setSttPath(next.helperPaths.stt)
    setSttModel(next.sttModel)
    setRetentionDays(String(next.retentionDays))
    setDailyRef(next.promptRefs.daily)
    setMinutesRef(next.promptRefs.minutes)
    setProcessDetailRef(next.promptRefs.processDetail)
  })

  const save = () => {
    const parsed = Number.parseInt(retentionDays(), 10)
    const days = Number.isFinite(parsed)
      ? Math.min(3650, Math.max(0, parsed))
      : props.settings.retentionDays
    props.onSave({
      ...props.settings,
      helperPaths: { audio: audioPath().trim(), stt: sttPath().trim() },
      sttModel: sttModel().trim(),
      retentionDays: days,
      promptRefs: {
        daily: dailyRef(),
        minutes: minutesRef(),
        processDetail: processDetailRef(),
      },
    })
  }

  // --- Helper health -----------------------------------------------------------
  const helperForField = (field: "audio" | "stt"): HelperHealthView | undefined => {
    const path = props.settings.helperPaths[field]
    const byPath = path
      ? props.helpers.find((helper) => helper.path === path)
      : undefined
    if (byPath) return byPath
    const namePattern = field === "audio"
      ? /audio|loopback|wasapi|grava/i
      : /stt|whisper|transcri|speech/i
    return props.helpers.find((helper) => namePattern.test(helper.name))
  }

  const healthBadge = (helper: () => HelperHealthView | undefined): JSX.Element => (
    <Show when={helper()}>
      {(found) => (
        <span
          role="status"
          style={{
            color: found().ok ? "var(--v2-state-fg-success)" : "var(--v2-state-fg-danger)",
          }}
        >
          {found().ok ? "Disponível" : (found().reason ?? "Indisponível")}
        </span>
      )}
    </Show>
  )

  // Native <select> over saved prompts — justified exception (see header):
  // the presentational props carry no host `ui`, so `ctx.ui.Select` (which
  // the host API offers for ordinary flat choice lists) is unavailable here.
  const promptSelect = (
    id: string,
    label: string,
    value: () => string,
    onChange: (value: string) => void,
  ): JSX.Element => (
    <div style={fieldStyle}>
      <label for={id}>{label}</label>
      <select
        id={id}
        style={inputStyle}
        value={value()}
        aria-label={label}
        disabled={busy()}
        onChange={(event) => onChange(event.currentTarget.value)}
      >
        <option value="">Não selecionado</option>
        <Show when={value() && !props.savedPrompts.some((prompt) => prompt.id === value())}>
          <option value={value()}>{value()}</option>
        </Show>
        <For each={props.savedPrompts}>
          {(prompt) => <option value={prompt.id}>{prompt.title}</option>}
        </For>
      </select>
    </div>
  )

  return (
    <section
      class="meeting-capture-settings"
      aria-label="Captura de reunião"
      aria-busy={busy()}
      style={sectionStyle}
    >
      <div>
        <h2 style={{ margin: "0 0 4px", "font-weight": "600" }}>Captura de reunião</h2>
        <p style={{ ...mutedStyle, margin: "0" }}>
          Gravação automática de chamadas do Teams enquanto o OpenCode estiver aberto.
        </p>
      </div>

      <Show when={busy()}>
        <p role="status" style={{ margin: "0" }}>Carregando…</p>
      </Show>
      <Show when={props.error}>
        <p role="alert" style={{ margin: "0", color: "var(--v2-state-fg-danger)" }}>{props.error}</p>
      </Show>

      {/* Current capture state + actions */}
      <section class="meeting-capture-settings-group" aria-label="Estado da captura" style={settingsGroupStyle}>
        <h3 style={settingsHeadingStyle}>Estado da captura</h3>
        <p role="status" style={{ margin: "0", display: "flex", "align-items": "center", gap: "8px" }}>
          <span
            aria-hidden="true"
            style={{
              width: "10px",
              height: "10px",
              "border-radius": "50%",
              "background-color": STATE_DOT_TOKENS[props.settings.state],
              "flex-shrink": "0",
            }}
          />
          <span>
            <strong>Estado atual:</strong> {STATE_LABELS[props.settings.state]}
          </span>
        </p>
        <label style={{ display: "flex", "align-items": "center", gap: "8px" }}>
          <input
            type="checkbox"
            checked={props.settings.armed}
            disabled={busy() || isRecording() || isProcessing()}
            onChange={() => props.onToggleArmed()}
          />
          <span>Armar captura automática</span>
        </label>
        <div style={{ display: "flex", gap: "8px", "flex-wrap": "wrap" }}>
          <button
            type="button"
            style={buttonStyle}
            disabled={busy() || !isRecording()}
            onClick={() => props.onPauseToggle()}
          >
            Pausar ou retomar
          </button>
          <button
            type="button"
            style={buttonStyle}
            disabled={busy() || !isRecording()}
            onClick={() => props.onStop()}
          >
            Encerrar gravação
          </button>
          <button
            type="button"
            style={{ ...buttonStyle, color: "var(--v2-state-fg-danger)", "border-color": "var(--v2-state-fg-danger)" }}
            disabled={busy() || !isRecording()}
            onClick={() => props.onDiscard()}
          >
            Descartar gravação
          </button>
        </div>
        <Show when={!isRecording()}>
          <p style={{ ...mutedStyle, margin: "0" }}>
            Pausar, encerrar e descartar ficam disponíveis durante a gravação.
          </p>
        </Show>
      </section>

      {/* Helper paths + health */}
      <section class="meeting-capture-settings-group" aria-label="Helpers e transcrição" style={settingsGroupStyle}>
        <h3 style={settingsHeadingStyle}>Helpers e transcrição</h3>
        <div style={fieldStyle}>
          <label for="meeting-capture-audio-path">Caminho do helper de áudio</label>
          <input
            id="meeting-capture-audio-path"
            type="text"
            style={inputStyle}
            value={audioPath()}
            disabled={busy()}
            onInput={(event) => setAudioPath(event.currentTarget.value)}
          />
          {healthBadge(() => helperForField("audio"))}
        </div>
        <div style={fieldStyle}>
          <label for="meeting-capture-stt-path">Caminho do helper de transcrição (STT)</label>
          <input
            id="meeting-capture-stt-path"
            type="text"
            style={inputStyle}
            value={sttPath()}
            disabled={busy()}
            onInput={(event) => setSttPath(event.currentTarget.value)}
          />
          {healthBadge(() => helperForField("stt"))}
        </div>
        <div style={fieldStyle}>
          <label for="meeting-capture-stt-model">Modelo de transcrição</label>
          <input
            id="meeting-capture-stt-model"
            type="text"
            style={inputStyle}
            value={sttModel()}
            disabled={busy()}
            onInput={(event) => setSttModel(event.currentTarget.value)}
          />
        </div>
        <Show
          when={props.helpers.length > 0}
          fallback={<p style={{ ...mutedStyle, margin: "0" }}>Nenhum helper com verificação de disponibilidade.</p>}
        >
          <ul aria-label="Disponibilidade dos helpers" style={{ margin: "0", "padding-left": "20px" }}>
            <For each={props.helpers}>
              {(helper) => (
                <li>
                  <strong>{helper.name}</strong>{" "}
                  <span style={mutedStyle}>{helper.path}</span>{" "}
                  {healthBadge(() => helper)}
                </li>
              )}
            </For>
          </ul>
        </Show>
      </section>

      {/* Retention */}
      <section class="meeting-capture-settings-group" aria-label="Retenção" style={settingsGroupStyle}>
        <h3 style={settingsHeadingStyle}>Retenção</h3>
        <div style={fieldStyle}>
          <label for="meeting-capture-retention-days">Retenção do áudio (dias)</label>
          <input
            id="meeting-capture-retention-days"
            type="number"
            min="0"
            max="3650"
            step="1"
            style={inputStyle}
            value={retentionDays()}
            disabled={busy()}
            onInput={(event) => setRetentionDays(event.currentTarget.value)}
          />
          <span style={mutedStyle}>
            Áudios são apagados após este prazo; transcrições e artefatos são mantidos.
          </span>
        </div>
      </section>

      {/* Saved-prompt references (editing lives in the prompts library) */}
      <section class="meeting-capture-settings-group" aria-label="Prompts salvos" style={settingsGroupStyle}>
        <h3 style={settingsHeadingStyle}>Prompts salvos</h3>
        {promptSelect(
          "meeting-capture-prompt-daily",
          "Prompt do acompanhamento diário",
          dailyRef,
          setDailyRef,
        )}
        {promptSelect(
          "meeting-capture-prompt-minutes",
          "Prompt da ata detalhada",
          minutesRef,
          setMinutesRef,
        )}
        {promptSelect(
          "meeting-capture-prompt-process",
          "Prompt do passo a passo do processo",
          processDetailRef,
          setProcessDetailRef,
        )}
        <Show when={props.savedPrompts.length === 0}>
          <p style={{ ...mutedStyle, margin: "0" }}>
            Nenhum prompt salvo disponível. Salve prompts na biblioteca de prompts salvos para
            selecioná-los aqui.
          </p>
        </Show>
      </section>

      {/* Provider / egress notice — verbatim from props */}
      <Show when={props.settings.providerNotice.trim()}>
        <section class="meeting-capture-settings-group" aria-label="Provedor e envio de dados" style={settingsGroupStyle}>
          <h3 style={settingsHeadingStyle}>Provedor e envio de dados</h3>
          <p role="note" style={{ margin: "0", ...mutedStyle }}>
            {props.settings.providerNotice}
          </p>
        </section>
      </Show>

      <footer
        style={{
          display: "flex",
          gap: "8px",
          "align-items": "center",
          "flex-wrap": "wrap",
          padding: "8px 0 0",
          "border-top": "1px solid var(--v2-border-border-muted)",
        }}
      >
        <button
          type="button"
          style={{ ...buttonStyle, "font-weight": "600" }}
          disabled={busy()}
          onClick={save}
        >
          Salvar configurações
        </button>
      </footer>
    </section>
  )
}
