import { For, Show, createMemo, createUniqueId } from "solid-js"
import { PromptActions, PromptCard, PromptDisclosure, PromptHistory, promptCardActionSize } from "../../ui/prompt-surfaces"
import type { PromptRecord } from "../types"
import type { createReusablePromptLibrary, PromptManagerTranslator } from "./library"
import type { ReusablePromptsManagerProps } from "./manager"

export function promptExcerpt(body: string): string {
  const text = body.replace(/\s+/g, " ").trim()
  const characters = Array.from(text)
  return characters.length > 160 ? `${characters.slice(0, 159).join("").trimEnd()}…` : text
}

export function newestUseFirst(timestamps: readonly string[]): string[] {
  return [...timestamps].sort((left, right) => Date.parse(right) - Date.parse(left))
}

export function ReusablePromptCard(props: {
  ui: Pick<ReusablePromptsManagerProps["ui"], "Button">
  prompt: PromptRecord
  library: ReturnType<typeof createReusablePromptLibrary>
  locale: string
  t: PromptManagerTranslator
  onUse?: (prompt: PromptRecord) => void
  canUse?: () => boolean
}) {
  const reasonID = createUniqueId()
  const history = createMemo(() => newestUseFirst(props.prompt.useHistory))
  const formatter = createMemo(() => new Intl.DateTimeFormat(props.locale || undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }))
  const canUse = () => Boolean(props.onUse) && (props.canUse?.() ?? true)
  const deleting = () => props.library.deletingID() === props.prompt.id
  const confirming = () => props.library.pendingDelete()?.id === props.prompt.id

  return (
    <PromptCard class="reusable-prompt-card">
      <div class="reusable-prompt-card-head">
        <h2>{props.prompt.title}</h2>
        <Show when={props.prompt.tags.length > 0}>
          <ul class="reusable-prompts-tags" aria-label={props.t("reusable.form.tags")}>
            <For each={props.prompt.tags}>{(tag) => <li>{tag}</li>}</For>
          </ul>
        </Show>
      </div>
      <p class="reusable-prompt-card-excerpt">{promptExcerpt(props.prompt.body)}</p>
      <PromptDisclosure showLabel={props.t("reusable.card.showPrompt")} hideLabel={props.t("reusable.card.hidePrompt")}>
        {props.prompt.body}
      </PromptDisclosure>
      <div class="reusable-prompt-card-controls">
        <PromptActions label={props.t("reusable.card.actions", { title: props.prompt.title })}
          describedBy={props.onUse && !canUse() ? reasonID : undefined}>
          <Show when={props.onUse}>
            <props.ui.Button
              variant="contrast"
              size={promptCardActionSize}
              disabled={!canUse() || props.library.actionBlocked()}
              onClick={() => {
                if (canUse() && !props.library.actionBlocked()) props.onUse?.(props.prompt)
              }}
            >
              {props.t("reusable.panel.use")}
            </props.ui.Button>
          </Show>
          <props.ui.Button
            variant="neutral"
            size={promptCardActionSize}
            disabled={props.library.actionBlocked()}
            onClick={(event) => props.library.openEdit(props.prompt, event.currentTarget as HTMLElement)}
          >
            {props.t("reusable.panel.edit")}
          </props.ui.Button>
          <props.ui.Button
            variant="danger"
            size={promptCardActionSize}
            busy={deleting()}
            disabled={props.library.actionBlocked()}
            onClick={() => props.library.requestDelete(props.prompt)}
          >
            {props.t("reusable.panel.delete")}
          </props.ui.Button>
        </PromptActions>
        <Show when={props.onUse && !canUse()}>
          <p class="reusable-prompt-use-unavailable" id={reasonID}>{props.t("reusable.panel.useUnavailable")}</p>
        </Show>
      </div>
      <Show when={confirming()}>
        <div class="reusable-prompts-confirm" role="group" aria-label={props.t("reusable.confirm.delete", { title: props.prompt.title })}>
          <p>{props.t("reusable.confirm.delete", { title: props.prompt.title })}</p>
          <PromptActions>
            <props.ui.Button onClick={props.library.cancelDelete}>{props.t("reusable.form.cancel")}</props.ui.Button>
            <props.ui.Button variant="danger" onClick={props.library.confirmDelete}>{props.t("reusable.panel.delete")}</props.ui.Button>
          </PromptActions>
        </div>
      </Show>
      <PromptHistory label={props.t("reusable.picker.useHistory", { count: history().length })}>
        <Show when={history().length > 0} fallback={<p>{props.t("reusable.picker.notUsedYet")}</p>}>
          <ol class="reusable-prompt-use-history">
            <For each={history()}>
              {(timestamp) => <li><time datetime={timestamp}>{formatter().format(new Date(timestamp))}</time></li>}
            </For>
          </ol>
        </Show>
      </PromptHistory>
    </PromptCard>
  )
}
