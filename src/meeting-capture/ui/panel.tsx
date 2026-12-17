import { For, Show, createEffect, createSignal, type JSX } from "solid-js"
import type { PanelProps } from "./types"

/**
 * Presentational per-project panel for meeting capture (Update 015,
 * task 015-18): today's register per person, open commitments, meeting
 * timeline, provisional-attribution confirmation, and the editable
 * client/project context card. All data arrives via props; user intent
 * leaves via callbacks. IPC/store wiring belongs to the orchestrator.
 *
 * Native controls: the fixed presentational props carry no host `ui`
 * object, so `ctx.ui.Button` is unavailable here; semantic native buttons
 * with visible text (and `aria-label` where the accessible name needs the
 * item title) are used instead. The context `<textarea>` is the DESIGN.md
 * documented exception for multiline content. Swapping to host controls
 * requires extending the props with `ui: Ui` at integration time.
 *
 * Bucket headings (Feito / Em andamento / Pontos de atenção / À Fazer) are
 * the owner's register format, rendered as data labels; routing them
 * through i18n `t()` is integration work (see report).
 */

function formatTime(at: number): string {
  if (!Number.isFinite(at)) return "—"
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(at))
  } catch {
    return "—"
  }
}

function isoTime(at: number): string {
  return Number.isFinite(at) ? new Date(at).toISOString() : ""
}

function daysOpenLabel(daysOpen: number): string {
  if (daysOpen === 0) return "hoje"
  return `há ${daysOpen} ${daysOpen === 1 ? "dia" : "dias"}`
}

const rootStyle: JSX.CSSProperties = {
  display: "flex",
  "flex-direction": "column",
  gap: "24px",
  padding: "16px",
  color: "var(--v2-text-text-base)",
  "min-width": "0",
}

const panelGroupStyle: JSX.CSSProperties = {
  display: "flex",
  "flex-direction": "column",
  gap: "12px",
  border: "1px solid var(--v2-border-border-muted)",
  "border-radius": "8px",
  "background-color": "var(--v2-background-bg-layer-01)",
  padding: "12px",
}

const mutedStyle: JSX.CSSProperties = { color: "var(--v2-text-text-muted)" }

const buttonStyle: JSX.CSSProperties = {
  padding: "6px 12px",
  border: "1px solid var(--v2-border-border-strong)",
  "border-radius": "8px",
  "background-color": "var(--v2-background-bg-layer-02)",
  color: "var(--v2-text-text-base)",
  font: "inherit",
  cursor: "pointer",
}

const cardStyle: JSX.CSSProperties = {
  border: "1px solid var(--v2-border-border-muted)",
  "border-radius": "8px",
  "background-color": "var(--v2-background-bg-layer-01)",
  padding: "12px",
  "min-width": "0",
}

const headingStyle: JSX.CSSProperties = { margin: "0", "font-weight": "600" }

const personDayStyle: JSX.CSSProperties = {
  display: "flex",
  "flex-direction": "column",
  gap: "12px",
  "min-width": "0",
}

export function MeetingProjectPanel(props: PanelProps) {
  const busy = () => props.loading ?? false

  // Editable context draft: initialized from props and re-synced only when
  // the parent pushes a new context (async load / post-save echo).
  const [contextDraft, setContextDraft] = createSignal(props.context)
  let lastSyncedContext = props.context
  createEffect(() => {
    if (props.context !== lastSyncedContext) {
      lastSyncedContext = props.context
      setContextDraft(props.context)
    }
  })
  const contextDirty = () => contextDraft() !== props.context

  const bucketBlock = (title: string, items: readonly string[]): JSX.Element => (
    <div style={{ display: "flex", "flex-direction": "column", gap: "8px" }}>
      <h5 style={{ margin: "0", "font-weight": "600" }}>{title}</h5>
      <Show
        when={items.length > 0}
        fallback={<span style={mutedStyle} aria-label={`${title}: sem itens`}>—</span>}
      >
        <ul style={{ margin: "0", "padding-left": "20px" }}>
          <For each={[...items]}>{(item) => <li>{item}</li>}</For>
        </ul>
      </Show>
    </div>
  )

  return (
    <section
      class="meeting-capture-panel"
      aria-labelledby="meeting-capture-project-title"
      aria-busy={busy()}
      style={rootStyle}
    >
      <header>
        <h2 id="meeting-capture-project-title" style={{ margin: "0 0 4px", "font-weight": "600" }}>
          {props.projectTitle || "Projeto"}
        </h2>
        <Show when={props.client}>
          <p style={{ ...mutedStyle, margin: "0" }}>{props.client}</p>
        </Show>
      </header>

      <Show when={props.stale}>
        <p role="status" style={{ margin: "0", color: "var(--v2-state-fg-warning)" }}>
          Dados possivelmente desatualizados.
        </p>
      </Show>
      <Show when={props.error}>
        <p role="alert" style={{ margin: "0", color: "var(--v2-state-fg-danger)" }}>
          {props.error}
        </p>
      </Show>
      <Show when={busy()}>
        <p role="status" style={{ margin: "0" }}>Carregando…</p>
      </Show>

      <Show when={props.provisionalCount > 0}>
        <div
          role="note"
          style={{
            ...cardStyle,
            display: "flex",
            "align-items": "center",
            gap: "8px",
            "flex-wrap": "wrap",
          }}
        >
          <span style={{ color: "var(--v2-state-fg-warning)", flex: "1 1 220px", "min-width": "0" }}>
            {props.provisionalCount === 1
              ? "Há 1 atribuição de falante provisória aguardando confirmação."
              : `Há ${props.provisionalCount} atribuições de falante provisórias aguardando confirmação.`}
          </span>
          <button
            type="button"
            style={buttonStyle}
            disabled={busy()}
            onClick={() => props.onConfirmSpeakers()}
          >
            Confirmar falantes
          </button>
        </div>
      </Show>

      {/* Today's register, grouped per person */}
      <section class="meeting-capture-panel-group" aria-label="Registro de hoje" style={panelGroupStyle}>
        <h3 style={headingStyle}>Hoje</h3>
        <Show
          when={props.today.length > 0}
          fallback={
            <Show when={!busy()}>
              <p style={{ ...mutedStyle, margin: "0" }}>Nenhum registro de hoje ainda.</p>
            </Show>
          }
        >
          <div
            style={{
              display: "grid",
              "grid-template-columns": "repeat(auto-fit, minmax(min(280px, 100%), 1fr))",
              gap: "12px",
            }}
          >
            <For each={props.today}>
              {(personDay) => (
                <section aria-label={personDay.person} style={personDayStyle}>
                  <h4 style={{ margin: "0", "font-weight": "600" }}>{personDay.person}</h4>
                  <div style={{ display: "flex", "flex-direction": "column", gap: "16px" }}>
                    {bucketBlock("Feito", personDay.done)}
                    {bucketBlock("Em andamento", personDay.inProgress)}
                    {bucketBlock("Pontos de atenção", personDay.attention)}
                    {bucketBlock("À Fazer", personDay.todo)}
                  </div>
                </section>
              )}
            </For>
          </div>
        </Show>
      </section>

      {/* Open commitments */}
      <section class="meeting-capture-panel-group" aria-label="Compromissos em aberto" style={panelGroupStyle}>
        <h3 style={headingStyle}>Compromissos em aberto</h3>
        <Show
          when={props.openCommitments.length > 0}
          fallback={
            <Show when={!busy()}>
              <p style={{ ...mutedStyle, margin: "0" }}>Nenhuma pendência em aberto.</p>
            </Show>
          }
        >
          <ul style={{ margin: "0", "padding-left": "20px" }}>
            <For each={props.openCommitments}>
              {(commitment) => (
                <li>
                  <strong>{commitment.person}</strong> — {commitment.item}{" "}
                  <span style={{ ...mutedStyle, "font-variant-numeric": "tabular-nums" }}>
                    ({daysOpenLabel(commitment.daysOpen)})
                  </span>
                </li>
              )}
            </For>
          </ul>
        </Show>
      </section>

      {/* Editable client/project context */}
      <section class="meeting-capture-panel-group" aria-label="Contexto do projeto" style={panelGroupStyle}>
        <h3 style={headingStyle}>Contexto do projeto</h3>
        <div style={{ display: "flex", "flex-direction": "column", gap: "8px" }}>
          <label for="meeting-capture-project-context">Contexto do cliente e do projeto</label>
          <textarea
            id="meeting-capture-project-context"
            rows={4}
            style={{
              width: "100%",
              "min-width": "0",
              padding: "6px 8px",
              border: "1px solid var(--v2-border-border-muted)",
              "border-radius": "8px",
              "background-color": "var(--v2-background-bg-layer-01)",
              color: "var(--v2-text-text-base)",
              font: "inherit",
              resize: "vertical",
            }}
            value={contextDraft()}
            disabled={busy()}
            onInput={(event) => setContextDraft(event.currentTarget.value)}
          />
          <div>
            <button
              type="button"
              style={buttonStyle}
              disabled={busy() || !contextDirty()}
              onClick={() => props.onSaveContext(contextDraft())}
            >
              Salvar contexto
            </button>
          </div>
        </div>
      </section>

      {/* Meeting timeline */}
      <section class="meeting-capture-panel-group" aria-label="Linha do tempo" style={panelGroupStyle}>
        <h3 style={headingStyle}>Linha do tempo</h3>
        <Show
          when={props.timeline.length > 0}
          fallback={
            <Show when={!busy()}>
              <p style={{ ...mutedStyle, margin: "0" }}>Nenhuma reunião registrada ainda.</p>
            </Show>
          }
        >
          <ol style={{ margin: "0", "padding-left": "20px", display: "flex", "flex-direction": "column", gap: "8px" }}>
            <For each={props.timeline}>
              {(item) => (
                <li>
                  <div
                    style={{
                      display: "flex",
                      "align-items": "center",
                      gap: "8px",
                      "flex-wrap": "wrap",
                    }}
                  >
                    <time
                      datetime={isoTime(item.at)}
                      style={{ ...mutedStyle, "font-variant-numeric": "tabular-nums" }}
                    >
                      {formatTime(item.at)}
                    </time>
                    <strong>{item.title}</strong>
                    <span style={mutedStyle}>{item.typeLabel}</span>
                    <span
                      role="status"
                      style={{
                        color: item.confirmed
                          ? "var(--v2-state-fg-success)"
                          : "var(--v2-state-fg-warning)",
                      }}
                    >
                      {item.confirmed ? "Confirmado" : "Provisório"}
                    </span>
                    <button
                      type="button"
                      style={buttonStyle}
                      disabled={busy()}
                      aria-label={`Abrir ${item.title}`}
                      onClick={() => props.onOpenMeeting(item.id)}
                    >
                      Abrir
                    </button>
                  </div>
                </li>
              )}
            </For>
          </ol>
        </Show>
      </section>
    </section>
  )
}
