import { Command, ComposerPill, Plugin, Slot, Style } from "@opencode/plugin/gui"
import type { ComposerPill as ComposerPillContribution, ComposerPillMenuProps, ComposerPillProps, ComposerPillView, MountedSession } from "@opencode/plugin/gui"
import type { MainContext } from "@opencode/plugin/gui/main"
import { For, Show, createSignal } from "solid-js"
import { createStore } from "solid-js/store"
import { catalogs, translate, translateText } from "./i18n"
import { buildProjectMenuTargets } from "./project-menu-targets"
import { moveSession } from "./session-move"
import { composeAsyncSetup, composeSetup, type AsyncSetup, type Setup } from "./setup"
import { ProviderUsage, type ProviderUsageAccount, type ProviderUsageResult } from "./provider-usage/rpc"
import { accountEmail, availabilityFor, bestAccountID, compactAccountLabel, formatPercent, formatPlan, knownPercent, quotaPillSummary, quotaSummaryTone, selectComposerPillAccount, usageText, usageWindowLabel } from "./provider-usage/format"
import { Dashboard } from "./provider-usage/ui/dashboard"
import { PanelTabs } from "./provider-usage/ui/panel"
import { UsageAnalytics } from "./provider-usage/ui/analytics-view"
import type { AnalyticsRange, AnalyticsStats } from "./provider-usage/analytics"
import { findResetEvents, parseResetSnapshot, resetLabel, resetSnapshot, type ResetSnapshot } from "./provider-usage/reset-events"
import quotaCss from "./provider-usage/ui/dashboard.css?inline"
import chatgptIcon from "./provider-usage/chatgpt.svg?raw"
import quotaIcon from "./provider-usage/quota.svg?raw"
import { scheduledPromptsMain } from "./scheduled-prompts/main"
import { registerScheduledPromptsUi, scheduledPromptsPanelKey } from "./scheduled-prompts/ui/register"

const pluginIcons = { chatgpt: chatgptIcon, quota: quotaIcon }
type GuiContext = Parameters<Plugin.Setup<{ icons: typeof pluginIcons }>>[0]
const PILL_WIDTH = 874
const PILL_VIEWPORT_RATIO = 0.78
const RESET_STORAGE_KEY = "codex-usage.reset-snapshot.v1"

function readResetSnapshot(): ResetSnapshot {
  try {
    return typeof localStorage === "undefined"
      ? {}
      : parseResetSnapshot(localStorage.getItem(RESET_STORAGE_KEY))
  } catch {
    return {}
  }
}

export function availableComposerWidth(viewportWidth?: number): number {
  return Math.min(PILL_WIDTH, viewportWidth === undefined ? PILL_WIDTH : viewportWidth * PILL_VIEWPORT_RATIO)
}

const toolkitGuiSetup: Setup<GuiContext> = (ctx) => {
    const t = (key: Parameters<typeof translate>[1]) => translate(ctx.locale.locale(), key)
    const [usage, setUsage] = createSignal<ProviderUsageResult>()
    const [usageError, setUsageError] = createSignal<string>()
    const [refreshing, setRefreshing] = createSignal(false)
    const [switching, setSwitching] = createSignal<string>()
    const [now, setNow] = createSignal(Math.floor(Date.now() / 1000))
    const [pillWidth, setPillWidth] = createSignal(0)
    const [analyticsRefreshVersion, setAnalyticsRefreshVersion] = createSignal(0)
    let stopped = false
    let inflight: Promise<void> | undefined
    let pendingFresh = false
    let eventRefresh: ReturnType<typeof setTimeout> | undefined
    let measureFrame: number | undefined
    let pillTarget: HTMLElement | undefined
    let pillElement: HTMLElement | undefined
    const eventController = new AbortController()
    const pillObserver = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(() => scheduleMeasure())
    const pillMutation = typeof MutationObserver === "undefined" ? undefined : new MutationObserver(() => scheduleMeasure())
    const measurePill = () => {
      if (typeof document === "undefined") return
      const ariaLabel = usageTranslate(ctx.locale.locale(), "Cotas por provedor")
      const pills = Array.from(document.querySelectorAll<HTMLElement>("[data-composer-pill]"))
        .filter((element) => element.getAttribute("aria-label")?.startsWith(ariaLabel))
      const pill = pills.find((element) => element.getClientRects().length > 0) ?? pills[0]
      if (pill !== pillElement) {
        pillElement?.classList.remove("codex-provider-usage-composer-pill")
        pillElement?.style.removeProperty("--codex-provider-usage-pill-max-width")
        pillElement = pill
      }
      const target = pill?.parentElement ?? pill
      if (target !== pillTarget) {
        if (pillTarget) pillObserver?.unobserve(pillTarget)
        pillTarget = target
        if (target) pillObserver?.observe(target)
      }
      if (!target) {
        setPillWidth(0)
        return
      }
      const width = availableComposerWidth(typeof window === "undefined" ? undefined : window.innerWidth)
      // ComposerPillView exposes no width option, so scope the host style override to this pill only.
      pill?.classList.add("codex-provider-usage-composer-pill")
      pill?.style.setProperty("--codex-provider-usage-pill-max-width", `${width}px`)
      setPillWidth((current) => Math.abs(current - width) > 1 ? width : current)
    }
    const scheduleMeasure = () => {
      if (stopped || measureFrame !== undefined || typeof window === "undefined") return
      measureFrame = window.requestAnimationFrame(() => {
        measureFrame = undefined
        measurePill()
      })
    }
    const refresh = (fresh = false): Promise<void> => {
      if (stopped) return Promise.resolve()
      if (inflight) {
        if (fresh) pendingFresh = true
        return inflight
      }
      setRefreshing(true)
      setNow(Math.floor(Date.now() / 1000))
      inflight = (async () => {
        try {
          const result = await ctx.client.rpc(ProviderUsage).read({ fresh }) as ProviderUsageResult
          if (stopped) return
           if (!result.ok) {
             setUsageError(result.error ? usageTranslate(ctx.locale.locale(), result.error) : usageTranslate(ctx.locale.locale(), "Não foi possível carregar as cotas"))
           } else {
             const previous = readResetSnapshot()
             const resets = findResetEvents(previous, result.accounts)
             try {
               if (typeof localStorage !== "undefined") {
                 localStorage.setItem(RESET_STORAGE_KEY, JSON.stringify(resetSnapshot(result.accounts, previous)))
               }
             } catch {
               // Quota refresh remains available when browser storage is unavailable.
             }
             for (const reset of resets) {
               const account = result.accounts.find((item) => item.id === reset.accountID)
               const email = account ? accountEmail(account) || account.label : "Conta ChatGPT"
               ctx.toast.show({
                 title: `${usageTranslate(ctx.locale.locale(), resetLabel(reset.window))} ${usageTranslate(ctx.locale.locale(), "reiniciada")}`,
                 description: email,
                 variant: "success",
               })
             }
             setUsage(result)
             setUsageError(undefined)
          }
        } catch {
          if (!stopped) setUsageError(usageTranslate(ctx.locale.locale(), "Não foi possível carregar as cotas"))
        } finally {
          inflight = undefined
          if (!stopped) setRefreshing(false)
          if (pendingFresh && !stopped) {
            pendingFresh = false
            void refresh(true)
          }
        }
      })()
      return inflight
    }
    const refreshAll = () => {
      setAnalyticsRefreshVersion((value) => value + 1)
      void refresh(true)
    }
    const activate = async (account: ProviderUsageAccount) => {
      if (switching()) return
      setSwitching(account.id)
      try {
        const result = await ctx.client.rpc(ProviderUsage).activate({ credentialID: account.id }) as { ok: boolean; error?: string }
        if (!result.ok) throw new Error(result.error ?? "Não foi possível trocar a conta")
        await refresh(true)
        ctx.toast.show({
          title: usageTranslate(ctx.locale.locale(), "Conta do provedor alterada"),
          description: accountEmail(account) || account.label,
          variant: "success",
        })
      } catch {
        ctx.toast.show({ title: usageTranslate(ctx.locale.locale(), "Não foi possível trocar a conta"), variant: "error" })
      } finally {
        if (!stopped) setSwitching(undefined)
      }
    }
    const stale = (account: ProviderUsageAccount) =>
      Boolean(usageError()) || Boolean(account.fetchedAt && now() - account.fetchedAt > 300)
    const bestID = () => bestAccountID((usage()?.accounts ?? []).filter((account) => !account.providerID || account.providerID === "openai"))
    ctx.add(Style, quotaCss)
    ctx.add(ComposerPill, {
      id: "provider-usage",
      order: 20,
      show: (_input: ComposerPillProps): ComposerPillView | undefined => {
        const accounts = usage()?.accounts ?? []
        const active = selectComposerPillAccount(accounts)
        if (!active) {
          if (!usage() && !usageError()) return undefined
          return {
            label: usageTranslate(ctx.locale.locale(), usage() ? "Nenhuma conta de provedor vinculada" : "Cotas indisponíveis"),
             icon: ctx.icons.quota,
            tone: "warning",
            title: usageTranslate(ctx.locale.locale(), "Cotas por provedor"),
          }
        }
        const availability = availabilityFor(active)
        return {
          label: quotaPillSummary(active, pillWidth(), ctx.locale.locale()),
           icon: ctx.icons.quota,
          tone: availability.tone === "danger" ? "danger" : availability.tone === "warning" ? "warning" : "success",
          title: `${usageTranslate(ctx.locale.locale(), "Cotas por provedor")} — ${accountEmail(active) || active.label}${active.planType ? ` · ${formatPlan(active.planType)}` : ""}`,
        }
      },
      menu: (input: ComposerPillMenuProps) => (
        <PanelTabs
          ui={ctx.ui}
          locale={ctx.locale.locale()}
          refresh={refreshAll}
          refreshing={refreshing}
          usage={() => (
            <UsageAnalytics
              ui={ctx.ui}
              locale={ctx.locale.locale()}
               icon={ctx.icons.quota}
              refreshVersion={analyticsRefreshVersion}
              load={async (range: AnalyticsRange, sessionID?: string) =>
                await ctx.client.rpc(ProviderUsage).analytics({
                  range,
                  ...(sessionID ? { sessionID } : {}),
                }) as AnalyticsStats}
            />
          )}
          quota={() => (
            <Dashboard
              ui={ctx.ui}
              locale={ctx.locale.locale()}
               icon={ctx.icons.quota}
               providerIcon={ctx.icons.chatgpt}
              data={usage}
              error={usageError}
              refreshing={refreshing}
              switching={switching}
              now={now}
              stale={stale}
              bestID={bestID}
              activate={(account) => void activate(account)}
              refresh={refreshAll}
              openUsage={() => {
                input.close()
                void ctx.system.openExternal("https://chatgpt.com/codex/settings/usage")
              }}
              openConnections={() => {
                input.close()
                ctx.layout.settings("providers")
              }}
            />
          )}
        />
      ),
    } satisfies ComposerPillContribution)
    ctx.add(Slot, {
      at: "window.bottom",
      order: 20,
      render: () => <BottomQuotaStrip accounts={() => usage()?.accounts ?? []} locale={ctx.locale.locale()} />,
    })
    const usageTicker = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 15_000)
    const usageRefresh = setInterval(() => void refresh(), 120_000)
    if (typeof document !== "undefined" && document.body && pillMutation) {
      pillMutation.observe(document.body, { childList: true, subtree: true })
    }
    if (typeof window !== "undefined") window.addEventListener("resize", scheduleMeasure)
    scheduleMeasure()
    void refresh()
    void (async () => {
      try {
        const stream = ctx.client.event.subscribe({
          types: ["session.idle", "session.execution.succeeded", "credential.switched", "credential.updated"],
          signal: eventController.signal,
        })
        for await (const event of stream) {
          if (stopped) break
          if (eventRefresh) clearTimeout(eventRefresh)
          if (event.type === "session.idle" || event.type === "session.execution.succeeded") {
            eventRefresh = setTimeout(() => void refresh(true), 1_200)
          } else {
            void refresh(true)
          }
        }
      } catch {
        // Event subscriptions are optional; the periodic refresh remains active.
      }
    })()

    type ProjectList = Awaited<ReturnType<typeof ctx.client.project.list>>
    type ProjectMenuState =
      | { status: "loading" }
      | { status: "error" }
      | { status: "ready"; projects: ProjectList }

    const [projectLists, setProjectLists] = createStore<Record<string, ProjectMenuState>>({})

    const moveToProject = async (session: MountedSession, directory: string) => {
      const moving = ctx.toast.show({
        variant: "loading",
        title: t("status.moving"),
        persistent: true,
      })

      try {
        await moveSession(session.server.client, session.id, directory)
        ctx.toast.show({ variant: "success", title: t("status.moved") })
      } catch {
        ctx.toast.show({ variant: "error", title: t("status.failed") })
      } finally {
        moving.dismiss()
      }
    }

    const chooseProject = async (session: MountedSession) => {
      let projects: ProjectList
      try {
        projects = await session.server.client.project.list()
      } catch {
        ctx.toast.show({ variant: "error", title: t("menu.projectsFailed") })
        return
      }

      const targets = buildProjectMenuTargets(projects, session.project?.worktree)
      if (targets.length === 0) {
        ctx.toast.show({ variant: "error", title: t("menu.noProjects") })
        return
      }

      const directory = await ctx.dialogs.select({
        title: t("menu.moveSession"),
        placeholder: t("dialog.searchProjects"),
        options: targets.map((target) => ({
          title: target.label,
          description: target.directory,
          value: target.directory,
        })),
      })
      if (directory) await moveToProject(session, directory)
    }

    ctx.add(Command, {
      id: "move-session",
      get title() {
        return t("menu.moveSession")
      },
      get enabled() {
        return ctx.sessions.current() !== undefined
      },
      section: "session",
      bind: "mod+shift+m",
      run: () => {
        const session = ctx.sessions.current()
        if (session) void chooseProject(session)
      },
    })

    ctx.add(Slot, {
      at: "session.header",
      render: (input) => (
        <Show when={input.active}>
          <ctx.ui.Menu
            label={t("menu.sessionActions")}
            trigger={input.compact ? "icon" : "button"}
            icon="menu"
            items={[
              {
                label: t("menu.moveSession"),
                icon: "folder",
                keys: ctx.keybinds.keybind(`${ctx.id}.move-session`),
                onSelect: () => void chooseProject(input.session),
              },
              {
                label: t("menu.scheduledPrompts"),
                icon: "clock",
                onSelect: () => ctx.layout.open(scheduledPromptsPanelKey(ctx.id), input.session),
              },
            ]}
          />
        </Show>
      ),
    })

    ctx.add(Slot, {
      at: "session.location.menu",
      render: (input) => {
        const state = () => projectLists[input.session.server.id]
        const targets = () => {
          const current = state()
          if (current?.status !== "ready") return []

          return buildProjectMenuTargets(
            current.projects,
            input.session.project?.worktree,
          )
        }

        return (
          <ctx.ui.MenuSub
            label={t("menu.moveSession")}
            icon="folder"
            onOpenChange={(open) => {
              if (!open) return

              const session = input.session
              setProjectLists(session.server.id, { status: "loading" })
              void session.server.client.project.list()
                .then((projects) => {
                  setProjectLists(session.server.id, { status: "ready", projects })
                })
                .catch(() => {
                  setProjectLists(session.server.id, { status: "error" })
                })
            }}
          >
            <Show when={state()?.status === "loading"}>
              <ctx.ui.MenuItem
                label={t("menu.loadingProjects")}
                disabled
                onSelect={() => {}}
              />
            </Show>
            <Show when={state()?.status === "error"}>
              <ctx.ui.MenuItem
                label={t("menu.projectsFailed")}
                disabled
                onSelect={() => {}}
              />
            </Show>
            <Show when={state()?.status === "ready" && targets().length === 0}>
              <ctx.ui.MenuItem
                label={t("menu.noProjects")}
                disabled
                onSelect={() => {}}
              />
            </Show>
            <For each={targets()}>
              {(target) => (
                <ctx.ui.MenuItem
                  label={target.label}
                  icon="folder"
                  onSelect={() => void moveToProject(input.session, target.directory)}
                />
              )}
            </For>
          </ctx.ui.MenuSub>
        )
      },
    })

    return () => {
      stopped = true
      eventController.abort()
      clearInterval(usageTicker)
      clearInterval(usageRefresh)
      if (eventRefresh) clearTimeout(eventRefresh)
      if (measureFrame !== undefined && typeof window !== "undefined") window.cancelAnimationFrame(measureFrame)
      if (typeof window !== "undefined") window.removeEventListener("resize", scheduleMeasure)
      pillObserver?.disconnect()
      pillMutation?.disconnect()
      pillElement?.classList.remove("codex-provider-usage-composer-pill")
      pillElement?.style.removeProperty("--codex-provider-usage-pill-max-width")
    }
}

function usageTranslate(locale: string, message: string): string {
  return usageText(locale, message)
}

function summaryWindows(account: ProviderUsageAccount, locale: string): Array<{ label: string; remaining?: number; text?: string }> {
  if (account.windows?.length) {
    return account.windows.slice(0, 2).map((window, index) => ({
      label: usageWindowLabel(window, index, locale),
      remaining: window.remainingPercent,
      text: window.text,
    }))
  }
  return [
    ...(account.primary ? [{ label: usageWindowLabel(account.primary, 0, locale), remaining: knownPercent(account.primary) }] : []),
    ...(account.secondary ? [{ label: usageWindowLabel(account.secondary, 1, locale), remaining: knownPercent(account.secondary) }] : []),
  ]
}

function bottomPriority(account: ProviderUsageAccount, locale: string): number {
  const known = summaryWindows(account, locale).map((window) => window.remaining).filter((value): value is number => value !== undefined)
  return known.length ? Math.min(...known) : Number.POSITIVE_INFINITY
}

function BottomQuotaStrip(props: { accounts: () => ProviderUsageAccount[]; locale: string }) {
  const accounts = () => [...props.accounts()].sort((a, b) => bottomPriority(a, props.locale) - bottomPriority(b, props.locale))
  return (
    <div class="codex-bottom-strip" aria-label={usageTranslate(props.locale, "Cotas por provedor")}>
      <Show when={accounts().length > 0} fallback={<span class="codex-bottom-empty">{usageTranslate(props.locale, "Cotas por provedor indisponíveis")}</span>}>
        <For each={accounts()}>
          {(account) => (
            <span class={`codex-bottom-provider codex-bottom-provider-${quotaSummaryTone(account)}`}>
              <strong>{account.providerName || account.providerID || "OpenAI"}</strong>
              <span>{compactAccountLabel(account)}</span>
              <Show when={summaryWindows(account, props.locale).length > 0} fallback={<span class="codex-bottom-usage">{usageTranslate(props.locale, "Cota indisponível")}</span>}>
                <For each={summaryWindows(account, props.locale)}>
                  {(window) => <span class="codex-bottom-usage">{window.label} {window.text ? usageTranslate(props.locale, window.text) : formatPercent(window.remaining)}</span>}
                </For>
              </Show>
              <Show when={account.planType}>
                <span class="codex-bottom-plan">{formatPlan(account.planType)}</span>
              </Show>
            </span>
          )}
        </For>
      </Show>
    </div>
  )
}

const scheduledPromptsGuiSetup: Setup<GuiContext> = (ctx) =>
  registerScheduledPromptsUi(ctx, (locale, key, variables) => translateText(locale, key, variables))

export const guiSetups: Setup<GuiContext>[] = [toolkitGuiSetup, scheduledPromptsGuiSetup]
export const guiMainSetups: AsyncSetup<MainContext>[] = [scheduledPromptsMain]

export default Plugin.define({
  i18n: catalogs,
   icons: pluginIcons,
  setup: composeSetup(guiSetups),
  main: composeAsyncSetup(guiMainSetups),
})
