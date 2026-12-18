"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createScheduledQuotaGuard = createScheduledQuotaGuard;
exports.resolveServerClient = resolveServerClient;
exports.createScheduledPromptsMain = createScheduledPromptsMain;
exports.scheduledTaskStorage = scheduledTaskStorage;
exports.createLazyScheduledPromptLibrary = createLazyScheduledPromptLibrary;
const core_1 = require("./core");
const rpc_1 = require("../provider-usage/rpc");
const STORAGE_KEY = "scheduled-tasks.v1";
const TICK_MS = 15000;
function stableJSON(value) {
    if (Array.isArray(value))
        return `[${value.map(stableJSON).join(",")}]`;
    if (value && typeof value === "object") {
        return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableJSON(value[key])}`).join(",")}}`;
    }
    return JSON.stringify(value);
}
function hasOnlyKeys(value, allowed) {
    return value && typeof value === "object" && !Array.isArray(value) &&
        Object.keys(value).every((key) => allowed.has(key));
}
function hasKnownImportedTaskFields(raw) {
    if (!hasOnlyKeys(raw, new Set([
        "id", "title", "serverID", "targetSessionID", "prompt", "promptRef",
        "destination", "busyPolicy", "schedule", "status", "tags", "nextDueAt",
        "createdAt", "taskSessionID", "pauseReason", "pauseProviderID", "pausedAt",
        "history",
    ]))) {
        return false;
    }
    const scheduleFields = raw.schedule?.type === "once"
        ? new Set(["type", "at"])
        : raw.schedule?.type === "interval"
            ? new Set(["type", "minutes"])
            : undefined;
    if (!scheduleFields || !hasOnlyKeys(raw.schedule, scheduleFields)) {
        return false;
    }
    if (raw.promptRef !== undefined) {
        if (!hasOnlyKeys(raw.promptRef, new Set(["promptId", "variables"]))) {
            return false;
        }
        if (raw.promptRef.variables !== undefined &&
            (!raw.promptRef.variables || typeof raw.promptRef.variables !== "object" ||
                Array.isArray(raw.promptRef.variables))) {
            return false;
        }
    }
    if (raw.history !== undefined) {
        const historyFields = new Set([
            "at", "status", "reason", "responseID", "sessionID", "promptId", "revision",
        ]);
        if (!Array.isArray(raw.history) ||
            !raw.history.every((run) => hasOnlyKeys(run, historyFields))) {
            return false;
        }
    }
    return true;
}
function createScheduledQuotaGuard(clientFor) {
    return async (task) => {
        try {
            const client = clientFor(task.serverID);
            const session = await client.session.get({ sessionID: task.taskSessionID ?? task.targetSessionID });
            if (!session || typeof session !== "object" || Array.isArray(session))
                return undefined;
            const record = session;
            const data = record.data && typeof record.data === "object" && !Array.isArray(record.data)
                ? record.data
                : undefined;
            const model = record.model ?? data?.model;
            if (!model || typeof model !== "object" || Array.isArray(model))
                return undefined;
            const rawProviderID = model.providerID;
            if (typeof rawProviderID !== "string" || !rawProviderID.trim())
                return undefined;
            const providerID = rawProviderID.trim();
            if (typeof client.rpc !== "function")
                return undefined;
            const rpcClient = client.rpc(rpc_1.ProviderUsage);
            if (!rpcClient || typeof rpcClient !== "object" || typeof rpcClient.failoverPrepareScheduled !== "function") {
                return undefined;
            }
            const prepare = rpcClient.failoverPrepareScheduled;
            const result = await prepare({ providerID });
            const resultRecord = result && typeof result === "object" && !Array.isArray(result)
                ? result
                : undefined;
            return {
                pause: resultRecord?.pause === true,
                action: typeof resultRecord?.action === "string" ? resultRecord.action : undefined,
                reason: typeof resultRecord?.reason === "string" ? resultRecord.reason : undefined,
                providerID: typeof resultRecord?.providerID === "string" ? resultRecord.providerID : providerID,
            };
        }
        catch {
            return undefined;
        }
    };
}
async function inspectEndpointSession(client, targetSessionID, idleOnly) {
    const ids = await (0, core_1.collectSessionIDs)(targetSessionID, async (parentID) => {
        const sessions = await (0, core_1.collectPages)(async (cursor) => {
            const response = await client.session.list({ parentID, ...(cursor ? { cursor } : {}) });
            if (!response || typeof response !== "object" || !Array.isArray(response.data)) {
                throw new TypeError("invalid page");
            }
            const page = response;
            if (!page.cursor || typeof page.cursor !== "object" || Array.isArray(page.cursor)) {
                throw new TypeError("invalid page");
            }
            const next = page.cursor.next;
            if (next !== undefined && next !== null && typeof next !== "string")
                throw new TypeError("invalid page");
            return {
                data: page.data.map((item) => {
                    if (!item || typeof item !== "object" || Array.isArray(item))
                        throw new TypeError("invalid page");
                    const id = item.id;
                    if (typeof id !== "string" || !id)
                        throw new TypeError("invalid page");
                    return { id };
                }),
                cursor: page.cursor,
            };
        });
        return sessions;
    });
    const [activeMap, inboxes, requests] = await Promise.all([
        client.session.active(),
        Promise.all(ids.map((id) => client.session.inbox.list({ sessionID: id }))),
        idleOnly ? Promise.all(ids.flatMap((sessionID) => [
            client.session.form.list({ sessionID }),
            client.permission.list({ sessionID }),
        ])) : [],
    ]);
    if (![...inboxes, ...requests].every(Array.isArray))
        throw new TypeError("invalid pending activity");
    const running = [];
    for (const id of ids) {
        if (!Object.hasOwn(activeMap, id))
            continue;
        const status = activeMap[id];
        if (!status || typeof status !== "object" || status.type !== "running") {
            throw new TypeError("unrecognized session activity status");
        }
        running.push(id);
    }
    const queued = inboxes.flat().some((item) => Boolean(item && typeof item === "object" && item.delivery === "queue"));
    return {
        active: running.length > 0,
        background: running,
        pending: idleOnly ? [...inboxes, ...requests].some((items) => items.length > 0) : queued,
        activityVerified: true,
    };
}
function resolveServerClient(serverID, getEndpoint, createClient) {
    const endpoint = getEndpoint(serverID);
    if (!endpoint)
        throw Object.assign(new Error("server endpoint unavailable"), { code: "session-unavailable" });
    return createClient(endpoint);
}
function createScheduledPromptsMain(deps) {
    const now = deps.now ?? Date.now;
    const timers = deps.timers ?? globalThis;
    const inFlight = new Set();
    const waiters = new Map();
    const startup = now();
    let tasks = deps.storage.value.map((task) => (0, core_1.normalizeTask)(task, startup, "restore"));
    const needsRecovery = tasks.some((task) => task.status === "active" && task.nextDueAt <= startup);
    (0, core_1.recoverTasks)(tasks, startup);
    const persist = () => deps.storage.set(tasks);
    if (needsRecovery)
        persist();
    let disposed = false;
    const clientFor = (serverID) => {
        if (!serverID || serverID.length > 256)
            throw new TypeError("server id");
        const client = deps.endpoints.get(serverID);
        if (!client)
            throw Object.assign(new Error("server endpoint unavailable"), { code: "session-unavailable" });
        return client;
    };
    const assertAvailable = (taskID) => {
        if (inFlight.has(taskID))
            throw new Error("task is in flight");
    };
    const promptLookup = deps.promptLookup ?? (deps.promptLibrary
        ? async (promptId) => (await deps.promptLibrary.list()).prompts.find((prompt) => prompt.id === promptId) ?? null
        : undefined);
    const validate = async (task) => {
        try {
            await clientFor(task.serverID).session.get({ sessionID: task.targetSessionID });
            return true;
        }
        catch {
            return false;
        }
    };
    const completeAfterWait = (taskID, serverID, sessionID, runAt) => {
        const key = `${taskID}:${runAt}:${sessionID}`;
        const client = deps.endpoints.get(serverID);
        if (!client?.experimental?.session.wait || waiters.has(key))
            return;
        const controller = new AbortController();
        waiters.set(key, controller);
        void client.experimental.session.wait({ sessionID }, { signal: controller.signal }).then(() => {
            if (disposed || controller.signal.aborted)
                return;
            const task = tasks.find((item) => item.id === taskID && item.serverID === serverID);
            const run = task?.history.find((item) => item.at === runAt && item.sessionID === sessionID && item.status === "queued");
            if (!task || !run)
                return;
            run.status = "completed";
            run.reason = "session-completed";
            persist();
            deps.onRun?.({
                taskID: task.id, title: task.title, status: "completed",
                reason: "session-completed", sessionID,
            });
        }).catch(() => {
            // A failed or unavailable wait does not prove completion; retain the queued record.
        }).finally(() => {
            waiters.delete(key);
        });
    };
    const executeTask = async (task) => {
        if (disposed)
            return { status: "disposed" };
        if (inFlight.has(task.id))
            throw new Error("task already running");
        inFlight.add(task.id);
        try {
            const runAt = Math.max(now(), (task.history.at(-1)?.at ?? Number.NEGATIVE_INFINITY) + 1);
            const result = await (0, core_1.runTask)(task, {
                inspect: (sessionID) => inspectEndpointSession(clientFor(task.serverID), sessionID, task.busyPolicy === "idle-only"),
                validateTarget: () => validate(task),
                lookupPrompt: promptLookup,
                send: async (forTask, message, options) => {
                    if (disposed)
                        throw new Error("scheduler is disposed");
                    const client = clientFor(task.serverID);
                    const dispatch = await (0, core_1.dispatchTask)(client, forTask, message, options, async (updated) => {
                        task.taskSessionID = updated.taskSessionID;
                        persist();
                    });
                    return { sessionID: dispatch.sessionID };
                },
                persist: async () => persist(),
            }, { now: runAt });
            if (result.status === "paused" && (0, core_1.isPromptPauseReason)(result.reason)) {
                // Dangling/unresolvable saved-prompt reference: pause visibly for
                // repair instead of dispatching nothing. Repointing the task in the
                // editor (or resuming after the prompt is restored) reactivates it.
                (0, core_1.applyPromptRefPause)(task, { now: runAt, reason: result.reason });
            }
            const run = task.history.find((entry) => entry.at === runAt);
            if (run) {
                // The event is only a window invalidation hint. Persisted task
                // history remains authoritative; never forward prompt content.
                deps.onRun?.({
                    taskID: task.id,
                    title: task.title,
                    status: run.status,
                    reason: run.reason,
                    sessionID: run.sessionID,
                });
            }
            if (result.status === "queued" && result.sessionID) {
                completeAfterWait(task.id, task.serverID, result.sessionID, runAt);
            }
            persist();
            return result;
        }
        finally {
            inFlight.delete(task.id);
        }
    };
    const runner = (0, core_1.createTaskRunner)({
        read: () => tasks,
        write: persist,
        execute: executeTask,
        notify: () => { },
    });
    const evaluateQuotaGuard = async (task) => {
        if (!deps.quotaGuard)
            return undefined;
        try {
            return await deps.quotaGuard(structuredClone(task));
        }
        catch {
            return undefined;
        }
    };
    const pauseTaskForQuota = (task, result, at) => {
        const providerID = result.providerID ?? task.pauseProviderID ?? "unknown";
        if (typeof providerID !== "string" || !providerID.trim() || providerID.trim().length > 128)
            return false;
        const updated = { ...task };
        if (!(0, core_1.applyQuotaPause)(updated, { providerID, now: at, reason: "quota-exhausted" }))
            return false;
        const next = tasks.map((item) => item === task ? updated : item);
        deps.storage.set(next);
        tasks = next;
        deps.onRun?.({
            taskID: updated.id, title: updated.title, status: "paused",
            reason: "quota-exhausted", sessionID: updated.targetSessionID,
        });
        return true;
    };
    let tickInFlight;
    const tick = (time = now()) => {
        if (disposed)
            return Promise.resolve();
        if (tickInFlight)
            return tickInFlight;
        let currentTick;
        currentTick = (async () => {
            try {
                if (deps.quotaGuard && !disposed) {
                    const dueTasks = tasks.filter((task) => task.status === "active" && task.nextDueAt <= time && !inFlight.has(task.id));
                    for (const dueTask of dueTasks) {
                        if (disposed)
                            break;
                        const current = tasks.find((task) => task.id === dueTask.id);
                        if (!current || current.status !== "active" || current.nextDueAt > time || inFlight.has(current.id)) {
                            continue;
                        }
                        const result = await evaluateQuotaGuard(current);
                        if (result?.pause !== true || disposed)
                            continue;
                        const fresh = tasks.find((task) => task.id === current.id);
                        if (!fresh || fresh.status !== "active" || inFlight.has(fresh.id))
                            continue;
                        pauseTaskForQuota(fresh, result, time);
                    }
                }
                if (!disposed)
                    await runner.tick(time);
            }
            finally {
                if (tickInFlight === currentTick)
                    tickInFlight = undefined;
            }
        })();
        tickInFlight = currentTick;
        return currentTick;
    };
    const timer = timers.setInterval(() => { void tick(); }, TICK_MS);
    async function saveTask(input, existing) {
        const inputRecord = input;
        const taskID = existing?.id ?? inputRecord.id;
        if (taskID)
            assertAvailable(taskID);
        const normalized = (0, core_1.normalizeTask)({
            ...input,
            ...(existing ? {
                id: existing.id, createdAt: existing.createdAt, history: existing.history,
                status: existing.status,
                taskSessionID: (0, core_1.preservedTaskSession)(existing, inputRecord.serverID ?? "", inputRecord.targetSessionID ?? ""),
            } : {}),
            ...(existing && !Object.hasOwn(input, "tags") ? { tags: existing.tags } : {}),
        }, now());
        if (existing && JSON.stringify(existing.schedule) === JSON.stringify(normalized.schedule) &&
            !Object.hasOwn(input, "nextDueAt")) {
            normalized.nextDueAt = existing.nextDueAt;
        }
        // Repair path: repointing a prompt-paused task to a different saved
        // prompt reactivates it (the next tick resolves the new reference).
        if (existing?.status === "paused" && (0, core_1.isPromptPauseReason)(existing.pauseReason) &&
            normalized.promptRef && normalized.promptRef.promptId !== existing.promptRef?.promptId) {
            normalized.status = "active";
            delete normalized.pauseReason;
            delete normalized.pauseProviderID;
            delete normalized.pausedAt;
        }
        assertAvailable(normalized.id);
        if (!await validate(normalized))
            throw new Error("session unavailable");
        assertAvailable(normalized.id);
        const index = tasks.findIndex((task) => task.id === normalized.id);
        if (tasks[index] !== existing)
            throw new Error("task changed during save");
        const next = tasks.slice();
        if (index >= 0)
            next[index] = normalized;
        else
            next.push(normalized);
        // A rejected write must never leave a runnable task in the scheduler.
        deps.storage.set(next);
        tasks = next;
        return normalized;
    }
    const provider = {
        list: () => tasks.map((task) => structuredClone(task)),
        sessions: async ({ serverID }) => {
            const response = await clientFor(serverID).session.list();
            const sessions = Array.isArray(response) ? response : response?.data ?? [];
            return sessions.flatMap((item) => {
                const value = item;
                return typeof value.id === "string" ? [{ id: value.id, title: typeof value.title === "string" ? value.title : value.id, serverID }] : [];
            });
        },
        savedPrompts: async () => {
            if (!deps.promptLibrary)
                throw new Error("saved prompt library unavailable");
            const snapshot = await deps.promptLibrary.list();
            return snapshot.prompts.map((prompt) => (0, core_1.summarizeSavedPrompt)(prompt));
        },
        convertLegacy: async ({ id }) => {
            assertAvailable(id);
            const task = tasks.find((item) => item.id === id);
            if (!task)
                throw new Error("task not found");
            if (task.promptRef)
                throw new Error("task already references a saved prompt");
            if (!task.prompt)
                throw new Error("task has no embedded prompt to convert");
            if (!deps.promptLibrary)
                throw new Error("saved prompt library unavailable");
            const created = await deps.promptLibrary.create({
                title: task.title,
                tags: [...(task.tags ?? [])],
                body: task.prompt,
            });
            assertAvailable(id);
            const current = tasks.find((item) => item.id === id);
            if (!current || current !== task || current.promptRef || !current.prompt) {
                throw new Error("task changed during conversion");
            }
            const updated = { ...current, promptRef: { promptId: created.id } };
            delete updated.prompt;
            const next = tasks.map((item) => item === current ? updated : item);
            deps.storage.set(next);
            tasks = next;
            return updated;
        },
        add: async (input) => {
            const id = input?.id;
            if (typeof id === "string") {
                assertAvailable(id);
                if (tasks.some((task) => task.id === id))
                    throw new Error("task ID already exists");
            }
            return saveTask(input);
        },
        update: (input) => {
            const id = input.id;
            const existing = tasks.find((task) => task.id === id);
            if (!existing)
                throw new Error("task not found");
            return saveTask(input, existing);
        },
        remove: ({ id }) => {
            assertAvailable(id);
            const next = tasks.filter((task) => task.id !== id);
            deps.storage.set(next);
            tasks = next;
        },
        validateImportTasks: (records, options = {}) => {
            if (disposed)
                throw new Error("scheduler is disposed");
            if (!Array.isArray(records))
                throw new TypeError("imported tasks");
            if (inFlight.size > 0)
                throw new Error("tasks are in flight");
            const allowExisting = options?.allowExisting === true;
            const timestamp = options?.now ?? now();
            if (typeof timestamp !== "number" || !Number.isFinite(timestamp) || timestamp < 0)
                throw new TypeError("import timestamp");
            const ids = new Set();
            for (const record of records) {
                const raw = record && typeof record === "object" && !Array.isArray(record)
                    ? record
                    : undefined;
                if (!raw || !hasKnownImportedTaskFields(raw))
                    throw new TypeError("unknown imported task fields");
                const id = typeof raw?.id === "string" && raw.id ? raw.id : undefined;
                if (!id || ids.has(id) || (!allowExisting && tasks.some((task) => task.id === id)) ||
                    deps.storage.hasUnrecognizedID?.(id)) {
                    throw new TypeError("invalid imported task");
                }
                ids.add(id);
                const shouldPause = raw.status === "active" || raw.status === undefined;
                const candidate = shouldPause ? { ...raw, status: "paused" } : raw;
                (0, core_1.normalizeTask)(candidate, timestamp, "restore");
            }
        },
        matchesImportedTasks: (currentRecords, records, timestamp) => {
            if (!Array.isArray(currentRecords) || !Array.isArray(records) ||
                typeof timestamp !== "number" || !Number.isFinite(timestamp) || timestamp < 0) {
                return false;
            }
            try {
                const expected = records.map((record) => {
                    const raw = record && typeof record === "object" && !Array.isArray(record)
                        ? record
                        : undefined;
                    const shouldPause = raw?.status === "active" || raw?.status === undefined;
                    const candidate = raw && shouldPause ? { ...raw, status: "paused" } : raw;
                    return (0, core_1.normalizeTask)(candidate, timestamp, "restore");
                });
                return stableJSON(currentRecords) === stableJSON(expected);
            }
            catch {
                return false;
            }
        },
        pause: ({ id, paused }) => {
            assertAvailable(id);
            const task = tasks.find((item) => item.id === id);
            if (!task)
                throw new Error("task not found");
            if (task.status === "done")
                throw new Error("cannot change a completed task");
            let updated;
            if (paused) {
                updated = { ...task, status: "paused" };
                delete updated.pauseReason;
                delete updated.pauseProviderID;
                delete updated.pausedAt;
            }
            else if (task.status === "paused" && task.pauseReason === "quota-exhausted") {
                updated = { ...task };
                if (!(0, core_1.resumeQuotaPause)(updated, now()))
                    updated = { ...task, status: "active" };
            }
            else if (task.status === "paused" && (0, core_1.isPromptPauseReason)(task.pauseReason)) {
                updated = { ...task };
                if (!(0, core_1.resumePromptRefPause)(updated, now()))
                    updated = { ...task, status: "active" };
            }
            else {
                updated = { ...task, status: "active" };
                delete updated.pauseReason;
                delete updated.pauseProviderID;
                delete updated.pausedAt;
            }
            const next = tasks.map((item) => item === task ? updated : item);
            deps.storage.set(next);
            tasks = next;
        },
        importTasks: (records, sourceFingerprint, importedAt = now()) => {
            if (disposed)
                throw new Error("scheduler is disposed");
            if (!Array.isArray(records))
                throw new TypeError("imported tasks");
            if (typeof importedAt !== "number" || !Number.isFinite(importedAt) || importedAt < 0)
                throw new TypeError("import timestamp");
            if (inFlight.size > 0)
                throw new Error("tasks are in flight");
            const ids = new Set();
            const imported = [];
            const preserved = [];
            let paused = 0;
            for (const record of records) {
                const raw = record && typeof record === "object" && !Array.isArray(record)
                    ? record
                    : undefined;
                const shouldPause = raw?.status === "active" || raw?.status === undefined;
                const candidate = raw && shouldPause ? { ...raw, status: "paused" } : raw;
                const id = typeof raw?.id === "string" && raw.id ? raw.id : undefined;
                if (!id) {
                    preserved.push(candidate ?? record);
                    continue;
                }
                if (tasks.some((task) => task.id === id) || deps.storage.hasUnrecognizedID?.(id)) {
                    throw new Error("imported task ID conflicts with stored task");
                }
                if (ids.has(id)) {
                    preserved.push(candidate);
                    continue;
                }
                ids.add(id);
                try {
                    const normalized = (0, core_1.normalizeTask)(candidate, importedAt, "restore");
                    imported.push(normalized);
                    if (shouldPause && normalized.status === "paused")
                        paused += 1;
                }
                catch {
                    // Preserve malformed source rows on disk, but never schedule them.
                    preserved.push(candidate);
                }
            }
            const next = [...tasks, ...imported];
            if (deps.storage.import)
                deps.storage.import(next, preserved, sourceFingerprint, importedAt);
            else
                deps.storage.set(next);
            tasks = next;
            return { imported: imported.length, preserved: preserved.length, paused };
        },
        restoreImportStore: (value) => {
            if (disposed || inFlight.size > 0 || !value || typeof value !== "object" ||
                Array.isArray(value) || !Array.isArray(value.tasks) || value.tasks.length !== 0) {
                throw new TypeError("invalid import rollback state");
            }
            if (typeof deps.storage.restore !== "function")
                throw new Error("task Store cannot be restored atomically");
            deps.storage.restore(value);
            tasks = [];
        },
        runNow: async ({ id }) => {
            if (disposed)
                throw new Error("scheduler is disposed");
            let task = tasks.find((item) => item.id === id);
            if (!task)
                throw new Error("task not found");
            assertAvailable(task.id);
            if (task.status !== "active")
                throw new Error("only active tasks can run now");
            const guardResult = await evaluateQuotaGuard(task);
            if (guardResult?.pause === true) {
                const current = tasks.find((item) => item.id === task.id);
                if (!current)
                    throw new Error("task not found");
                assertAvailable(current.id);
                if (current.status !== "active") {
                    if (current.pauseReason === "quota-exhausted")
                        return { status: "paused", reason: "quota-exhausted" };
                    throw new Error("only active tasks can run now");
                }
                if (pauseTaskForQuota(current, guardResult, now()))
                    return { status: "paused", reason: "quota-exhausted" };
                task = current;
            }
            else {
                const current = tasks.find((item) => item.id === task.id);
                if (!current)
                    throw new Error("task not found");
                assertAvailable(current.id);
                if (current.status !== "active")
                    throw new Error("only active tasks can run now");
                task = current;
            }
            const updated = { ...task };
            const startedAt = now();
            if (updated.schedule.type === "interval") {
                updated.nextDueAt = (0, core_1.intervalDueAt)(startedAt, updated.schedule.minutes * 60000, startedAt);
            }
            else {
                updated.status = "done";
            }
            const next = tasks.map((item) => item === task ? updated : item);
            deps.storage.set(next);
            tasks = next;
            return executeTask(updated);
        },
        tick,
        dispose: () => {
            if (disposed)
                return;
            disposed = true;
            timers.clearInterval(timer);
            for (const controller of waiters.values())
                controller.abort();
            waiters.clear();
        },
    };
    return provider;
}
function scheduledTaskStorage(store) {
    const value = [];
    const unrecognized = [];
    const ids = new Set();
    for (const raw of store.value.tasks) {
        try {
            const rawID = raw && typeof raw === "object" && !Array.isArray(raw)
                ? raw.id
                : undefined;
            if (typeof rawID === "string" && rawID) {
                if (ids.has(rawID))
                    throw new TypeError("duplicate task ID");
                ids.add(rawID);
            }
            const task = (0, core_1.normalizeTask)(raw, Date.now(), "restore");
            if (typeof rawID !== "string" || !rawID) {
                if (ids.has(task.id))
                    throw new TypeError("duplicate task ID");
                ids.add(task.id);
            }
            value.push(task);
        }
        catch {
            // Keep incompatible records on disk, but never schedule them.
            unrecognized.push(raw);
        }
    }
    return {
        value,
        set(tasks) { store.set({ tasks: [...tasks, ...unrecognized] }); },
        import(tasks, preserved, sourceFingerprint, importedAt) {
            store.set({
                tasks: [...tasks, ...unrecognized, ...preserved],
                ...(typeof sourceFingerprint === "string"
                    ? {
                        legacyImportFingerprint: sourceFingerprint,
                        ...(typeof importedAt === "number" ? { legacyImportAt: importedAt } : {}),
                    }
                    : {}),
            });
            unrecognized.push(...preserved);
        },
        restore(value) {
            store.set(value);
        },
        hasUnrecognizedID(id) {
            return unrecognized.some((record) => record && typeof record === "object" && !Array.isArray(record) &&
                record.id === id);
        },
    };
}
function createLazyScheduledPromptLibrary(load) {
    let library;
    let pending;
    const getLibrary = () => {
        if (library)
            return Promise.resolve(library);
        if (!pending) {
            pending = load().then((loaded) => {
                library = loaded;
                return loaded;
            }).finally(() => {
                pending = undefined;
            });
        }
        return pending;
    };
    return {
        list: async () => (await getLibrary()).list(),
        create: async (draft) => (await getLibrary()).create(draft),
    };
}
