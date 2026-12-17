import { createSignal, type JSX } from "solid-js"
import type { Ui, UiSelectProps } from "@opencode/plugin/gui"
import { tagFilterOption, tagFromFilterOption } from "./tag-filter"

export const promptCardActionSize = "small"

export function PromptToolbar(props: { count: JSX.Element; children?: JSX.Element }) {
  return (
    <div class="toolkit-prompt-toolbar">
      <span class="toolkit-prompt-count">{props.count}</span>
      {props.children}
    </div>
  )
}

export function PromptTagFilter(props: {
  ui: { Select(props: UiSelectProps): JSX.Element }
  activeTag: string
  tags: readonly string[]
  label: string
  allTagsLabel: string
  onChange: (tag: string) => void
}) {
  return (
    <props.ui.Select
      label={props.label}
      value={tagFilterOption(props.activeTag)}
      onChange={(option) => props.onChange(tagFromFilterOption(option))}
      options={[
        { value: tagFilterOption(""), label: props.allTagsLabel },
        ...props.tags.map((tag) => ({ value: tagFilterOption(tag), label: tag })),
      ]}
    />
  )
}

export function PromptCreateButton(props: {
  ui: Pick<Ui, "Button">
  children: JSX.Element
  onClick?: Parameters<Ui["Button"]>[0]["onClick"]
  disabled?: boolean
}) {
  return (
    <props.ui.Button variant="contrast" size="normal" onClick={props.onClick} disabled={props.disabled}>
      {props.children}
    </props.ui.Button>
  )
}

export function PromptCard(props: { children: JSX.Element; class?: string }) {
  return (
    <article class={props.class ? `toolkit-prompt-card ${props.class}` : "toolkit-prompt-card"}>
      {props.children}
    </article>
  )
}

export function PromptActions(props: { children: JSX.Element; label?: string; describedBy?: string }) {
  return (
    <div class="toolkit-prompt-actions" role="group" aria-label={props.label} aria-describedby={props.describedBy}>
      {props.children}
    </div>
  )
}

export function PromptDisclosure(props: { showLabel: string; hideLabel?: string; children: JSX.Element }) {
  const [isOpen, setIsOpen] = createSignal(false)

  return (
    <details class="toolkit-prompt-disclosure" onToggle={(event) => setIsOpen(event.currentTarget.open)}>
      <summary>{isOpen() ? props.hideLabel ?? props.showLabel : props.showLabel}</summary>
      <pre class="toolkit-prompt-body">{props.children}</pre>
    </details>
  )
}

export function PromptHistory(props: { label: string; children: JSX.Element }) {
  return (
    <details class="toolkit-prompt-history">
      <summary>{props.label}</summary>
      <div class="toolkit-prompt-history-content">{props.children}</div>
    </details>
  )
}
