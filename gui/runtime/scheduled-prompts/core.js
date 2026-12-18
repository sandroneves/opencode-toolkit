"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MAX_HISTORY_PER_TASK = exports.MAX_INTERVAL_MINUTES = void 0;
exports.isPromptPauseReason = isPromptPauseReason;
exports.normalizeTask = normalizeTask;
exports.filterScheduledTasks = filterScheduledTasks;
exports.filterSavedPromptSummaries = filterSavedPromptSummaries;
exports.summarizeSavedPrompt = summarizeSavedPrompt;
exports.listScheduledTaskTags = listScheduledTaskTags;
exports.intervalDueAt = intervalDueAt;
exports.applyQuotaPause = applyQuotaPause;
exports.resumeQuotaPause = resumeQuotaPause;
exports.applyPromptRefPause = applyPromptRefPause;
exports.resumePromptRefPause = resumePromptRefPause;
exports.resolveTaskPrompt = resolveTaskPrompt;
exports.collectSessionIDs = collectSessionIDs;
exports.collectPages = collectPages;
exports.dispatchTask = dispatchTask;
exports.preservedTaskSession = preservedTaskSession;
exports.canEvaluate = canEvaluate;
exports.appendRun = appendRun;
exports.runTask = runTask;
exports.recoverTasks = recoverTasks;
exports.createTaskRunner = createTaskRunner;
const core_1 = require("../reusable-prompts/core");
Object.defineProperty(exports, "promptVariables", { enumerable: true, get: function () { return core_1.promptVariables; } });
const types_1 = require("./types");
exports.MAX_INTERVAL_MINUTES = 43_200;
exports.MAX_HISTORY_PER_TASK = 100;
function sanitizeTaskTags(value) {
    if (!Array.isArray(value))
        return [];
    const candidates = Array.from(value);
    if (!candidates.every((tag) => typeof tag === "string"))
        return [];
    const tags = [];
    const seen = new Set();
    for (const candidate of candidates) {
        const tag = candidate.trim();
        const key = tag.toLowerCase();
        if (!key || seen.has(key))
            continue;
        seen.add(key);
        tags.push(tag);
    }
    return tags;
}
const VARIABLE_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;
const MAX_PROMPT_VARIABLES = 100;
function sanitizePromptRef(value) {
    if (!value || typeof value !== "object" || Array.isArray(value))
        throw new TypeError("prompt");
    const raw = value;
    const promptId = typeof raw.promptId === "string" ? raw.promptId.trim() : "";
    if (!promptId || promptId.length > 256)
        throw new TypeError("prompt");
    if (raw.variables === undefined)
        return { promptId };
    if (!raw.variables || typeof raw.variables !== "object" || Array.isArray(raw.variables)) {
        throw new TypeError("prompt");
    }
    const entries = Object.entries(raw.variables);
    if (entries.length > MAX_PROMPT_VARIABLES)
        throw new TypeError("prompt");
    const variables = {};
    for (const [name, variableValue] of entries) {
        if (!VARIABLE_NAME_PATTERN.test(name) || typeof variableValue !== "string") {
            throw new TypeError("prompt");
        }
        if (variableValue.length > 20_000)
            throw new TypeError("prompt");
        if (variableValue.trim())
            variables[name] = variableValue;
    }
    return Object.keys(variables).length > 0 ? { promptId, variables } : { promptId };
}
function isPromptPauseReason(value) {
    return typeof value === "string" && types_1.PROMPT_PAUSE_REASONS.includes(value);
}
function sanitizeRun(run) {
    if (!run || typeof run !== "object")
        return null;
    const value = run;
    return {
        at: typeof value.at === "number" && Number.isFinite(value.at) ? value.at : Date.now(),
        status: typeof value.status === "string" ? value.status.slice(0, 40) : "unknown",
        reason: typeof value.reason === "string" ? value.reason.slice(0, 80) : "unknown",
        ...(typeof value.responseID === "string" ? { responseID: value.responseID.slice(0, 200) } : {}),
        ...(typeof value.sessionID === "string" ? { sessionID: value.sessionID.slice(0, 200) } : {}),
        ...(typeof value.promptId === "string" && value.promptId.trim() ? { promptId: value.promptId.trim().slice(0, 256) } : {}),
        ...(typeof value.revision === "string" && value.revision.trim() ? { revision: value.revision.trim().slice(0, 256) } : {}),
    };
}
function normalizeTask(input, now = Date.now(), mode = "save") {
    if (!input || typeof input !== "object")
        throw new TypeError("task");
    const raw = input;
    const title = typeof raw.title === "string" ? raw.title.trim() : "";
    if (!title || title.length > 120)
        throw new TypeError("title");
    const prompt = typeof raw.prompt === "string" ? raw.prompt.trim() : "";
    if (prompt.length > 20_000)
        throw new TypeError("prompt");
    const promptRef = raw.promptRef === undefined ? undefined : sanitizePromptRef(raw.promptRef);
    if (!promptRef && !prompt)
        throw new TypeError("prompt");
    const serverID = typeof raw.serverID === "string" ? raw.serverID.trim() : "";
    if (!serverID || serverID.length > 256)
        throw new TypeError("server id");
    const scheduleInput = raw.schedule;
    if (!scheduleInput || !["once", "interval"].includes(String(scheduleInput.type)))
        throw new TypeError("schedule");
    const schedule = scheduleInput.type === "once"
        ? { type: "once", at: new Date(scheduleInput.at).getTime() }
        : { type: "interval", minutes: scheduleInput.minutes };
    if (schedule.type === "once" && (!Number.isFinite(schedule.at) || (mode === "save" && schedule.at <= now)))
        throw new TypeError("schedule");
    if (schedule.type === "interval" &&
        (!Number.isInteger(schedule.minutes) || schedule.minutes < 1 || schedule.minutes > exports.MAX_INTERVAL_MINUTES)) {
        throw new TypeError("interval");
    }
    if (!raw.targetSessionID || typeof raw.targetSessionID !== "string")
        throw new TypeError("target session");
    const destination = (raw.destination ?? "target");
    if (!["target", "task", "new"].includes(destination))
        throw new TypeError("destination");
    const busyPolicy = raw.busyPolicy ?? "queue";
    if (!["queue", "idle-only"].includes(busyPolicy))
        throw new TypeError("busy policy");
    if (raw.status !== undefined && !["active", "paused", "done"].includes(raw.status)) {
        throw new TypeError("status");
    }
    const status = (raw.status ?? "active");
    const isQuotaPaused = status === "paused" && raw.pauseReason === "quota-exhausted";
    const promptPauseReason = status === "paused" && isPromptPauseReason(raw.pauseReason)
        ? raw.pauseReason
        : undefined;
    const pauseProviderID = isQuotaPaused && typeof raw.pauseProviderID === "string"
        ? raw.pauseProviderID.trim().toLowerCase()
        : "";
    const validPauseProviderID = pauseProviderID && pauseProviderID.length <= 128 ? pauseProviderID : undefined;
    const validPausedAt = (isQuotaPaused || promptPauseReason) && typeof raw.pausedAt === "number" &&
        Number.isFinite(raw.pausedAt) && raw.pausedAt >= 0
        ? raw.pausedAt
        : undefined;
    const createdAt = typeof raw.createdAt === "number" && Number.isFinite(raw.createdAt) ? raw.createdAt : now;
    const id = typeof raw.id === "string" && raw.id ? raw.id : crypto.randomUUID();
    return {
        id, title, serverID, targetSessionID: raw.targetSessionID,
        ...(prompt ? { prompt } : {}),
        ...(promptRef ? { promptRef } : {}),
        destination, busyPolicy: busyPolicy, schedule, status,
        tags: sanitizeTaskTags(raw.tags),
        nextDueAt: typeof raw.nextDueAt === "number" && Number.isFinite(raw.nextDueAt)
            ? raw.nextDueAt
            : schedule.type === "once" ? schedule.at : createdAt + schedule.minutes * 60_000,
        ...(typeof raw.createdAt === "number" ? { createdAt: raw.createdAt } : {}),
        ...(typeof raw.taskSessionID === "string" ? { taskSessionID: raw.taskSessionID } : {}),
        ...(isQuotaPaused ? { pauseReason: "quota-exhausted" } : {}),
        ...(promptPauseReason ? { pauseReason: promptPauseReason } : {}),
        ...(validPauseProviderID ? { pauseProviderID: validPauseProviderID } : {}),
        ...(validPausedAt !== undefined ? { pausedAt: validPausedAt } : {}),
        history: Array.isArray(raw.history)
            ? raw.history.slice(-exports.MAX_HISTORY_PER_TASK).map(sanitizeRun).filter((run) => Boolean(run))
            : [],
    };
}
function filterScheduledTasks(tasks, query, activeTag) {
    const needle = query.trim().toLowerCase();
    const tag = activeTag?.trim().toLowerCase() ?? "";
    return tasks.filter((task) => (!needle || task.title.toLowerCase().includes(needle) ||
        (task.prompt ?? "").toLowerCase().includes(needle) ||
        (task.promptRef?.promptId ?? "").toLowerCase().includes(needle)) &&
        (!tag || (task.tags ?? []).some((value) => value.trim().toLowerCase() === tag)));
}
function filterSavedPromptSummaries(prompts, query, activeTag) {
    const needle = query.trim().toLowerCase();
    const tag = activeTag?.trim().toLowerCase() ?? "";
    return prompts.filter((prompt) => (!needle || prompt.title.toLowerCase().includes(needle) ||
        prompt.id.toLowerCase().includes(needle) ||
        prompt.tags.some((value) => value.trim().toLowerCase().includes(needle))) &&
        (!tag || prompt.tags.some((value) => value.trim().toLowerCase() === tag)));
}
function summarizeSavedPrompt(record) {
    return {
        id: record.id,
        title: record.title,
        tags: [...record.tags],
        variables: (0, core_1.promptVariables)(record.body),
        revision: record.revision,
    };
}
function listScheduledTaskTags(tasks) {
    const tags = new Map();
    for (const task of tasks) {
        for (const value of task.tags ?? []) {
            const tag = value.trim();
            const key = tag.toLowerCase();
            if (key && !tags.has(key))
                tags.set(key, tag);
        }
    }
    return [...tags.values()].sort((left, right) => left.localeCompare(right, undefined, { sensitivity: "base" }) || left.localeCompare(right));
}
function intervalDueAt(previousDueAt, intervalMs, now) {
    if (![previousDueAt, intervalMs, now].every(Number.isFinite) || intervalMs <= 0) {
        throw new TypeError("interval");
    }
    if (previousDueAt > now)
        return previousDueAt;
    return previousDueAt + (Math.floor((now - previousDueAt) / intervalMs) + 1) * intervalMs;
}
function applyQuotaPause(task, options) {
    if (!task || task.status !== "active")
        return false;
    const providerID = typeof options?.providerID === "string"
        ? options.providerID.trim().toLowerCase()
        : "";
    if (!providerID || providerID.length > 128)
        return false;
    if (typeof options?.now !== "number" || !Number.isFinite(options.now) || options.now < 0)
        return false;
    const reason = typeof options.reason === "string" && options.reason.trim()
        ? options.reason.trim()
        : "quota-exhausted";
    task.status = "paused";
    task.pauseReason = reason;
    task.pauseProviderID = providerID;
    task.pausedAt = options.now;
    return true;
}
function resumePausedTask(task, now) {
    task.status = "active";
    delete task.pauseReason;
    delete task.pauseProviderID;
    delete task.pausedAt;
    if (task.schedule?.type === "interval" &&
        Number.isInteger(task.schedule.minutes) && task.schedule.minutes > 0 &&
        typeof now === "number" && Number.isFinite(now) && Number.isFinite(task.nextDueAt)) {
        task.nextDueAt = intervalDueAt(task.nextDueAt, task.schedule.minutes * 60_000, now);
    }
    else if (task.schedule?.type === "once" && typeof now === "number" && Number.isFinite(now)) {
        task.nextDueAt = now;
    }
    return true;
}
function resumeQuotaPause(task, now) {
    if (!task || task.status !== "paused" || task.pauseReason !== "quota-exhausted")
        return false;
    return resumePausedTask(task, now);
}
function applyPromptRefPause(task, options) {
    if (!task || typeof options?.now !== "number" || !Number.isFinite(options.now) || options.now < 0)
        return false;
    const reason = isPromptPauseReason(options.reason) ? options.reason : "prompt-ref-missing";
    // A one-time task run through runNow is pre-marked done before dispatch; a
    // dangling reference must override that so the task stays repairable.
    if (task.status === "paused" && isPromptPauseReason(task.pauseReason))
        return false;
    task.status = "paused";
    task.pauseReason = reason;
    delete task.pauseProviderID;
    task.pausedAt = options.now;
    return true;
}
function resumePromptRefPause(task, now) {
    if (!task || task.status !== "paused" || !isPromptPauseReason(task.pauseReason))
        return false;
    return resumePausedTask(task, now);
}
/**
 * Resolve the text to dispatch for a task (015-21/015-22, D11). Legacy
 * embedded prompts pass through unchanged; referenced prompts are read from
 * the saved-prompt library through `lookup` (current text + revision),
 * `{{variables}}` are substituted from the per-task reference, and the
 * resolved identity is returned for the run-record snapshot. A missing
 * library record (or unavailable lookup) is a dangling reference; a prompt
 * whose required variables have no nonblank per-task value cannot render.
 */
async function resolveTaskPrompt(task, lookup) {
    const promptRef = task?.promptRef;
    if (!promptRef?.promptId) {
        return task?.prompt
            ? { ok: true, message: task.prompt }
            : { ok: false, reason: "prompt-ref-missing" };
    }
    const promptId = promptRef.promptId;
    if (!lookup)
        return { ok: false, reason: "prompt-ref-missing", promptId };
    let record;
    try {
        record = await lookup(promptId);
    }
    catch {
        return { ok: false, reason: "prompt-ref-missing", promptId };
    }
    if (!record || record.id !== promptId || typeof record.body !== "string" || !record.body.trim() ||
        typeof record.revision !== "string" || !record.revision.trim()) {
        return { ok: false, reason: "prompt-ref-missing", promptId };
    }
    try {
        const message = (0, core_1.renderPrompt)(record.body, promptRef.variables ?? {});
        return { ok: true, message, promptId: record.id, revision: record.revision };
    }
    catch {
        return { ok: false, reason: "prompt-variable-missing", promptId };
    }
}
async function collectSessionIDs(targetID, listChildren, limit = 10_000) {
    if (typeof targetID !== "string" || !targetID)
        throw new TypeError("target session");
    const result = [targetID];
    const seen = new Set(result);
    const pending = [targetID];
    while (pending.length) {
        const parentID = pending.shift();
        const children = await listChildren(parentID);
        for (const child of children) {
            if (!child || typeof child.id !== "string" || !child.id || seen.has(child.id))
                continue;
            seen.add(child.id);
            result.push(child.id);
            pending.push(child.id);
            if (result.length > limit)
                throw new RangeError("too many descendant sessions");
        }
    }
    return result;
}
async function collectPages(fetchPage, maxPages = 100) {
    const items = [];
    let cursor;
    for (let pageNumber = 0; pageNumber < maxPages; pageNumber++) {
        const page = await fetchPage(cursor);
        if (!page || !Array.isArray(page.data))
            throw new TypeError("invalid page");
        items.push(...page.data);
        const pageCursor = page.cursor;
        if (pageCursor !== undefined && pageCursor !== null &&
            (typeof pageCursor !== "object" || Array.isArray(pageCursor))) {
            throw new TypeError("invalid cursor");
        }
        const nextCursor = pageCursor?.next;
        if (nextCursor !== undefined && nextCursor !== null &&
            (typeof nextCursor !== "string" || !nextCursor)) {
            throw new TypeError("invalid cursor");
        }
        cursor = typeof nextCursor === "string" ? nextCursor : undefined;
        if (!cursor)
            return items;
    }
    throw new RangeError("page limit exceeded");
}
/**
 * @param {(task: any) => Promise<void>} [persist]
 */
async function dispatchTask(api, task, message, options, persist = async () => { }) {
    let destinationID = task.targetSessionID;
    if (options.destination === "task") {
        if (task.taskSessionID)
            destinationID = task.taskSessionID;
        else {
            const child = await api.session.fork({ sessionID: task.targetSessionID });
            task.taskSessionID = child.id;
            await persist(task);
            destinationID = child.id;
        }
    }
    else if (options.destination === "new") {
        const child = await api.session.fork({ sessionID: task.targetSessionID });
        destinationID = child.id;
    }
    const result = await api.session.prompt({ sessionID: destinationID, text: message, delivery: options.delivery });
    return { result, sessionID: destinationID };
}
function preservedTaskSession(existing, serverID, targetSessionID) {
    return existing?.serverID === serverID && existing.targetSessionID === targetSessionID &&
        typeof existing.taskSessionID === "string"
        ? existing.taskSessionID
        : undefined;
}
function canEvaluate(snapshot) {
    const { active, background, pending } = snapshot ?? {};
    return active === false && Array.isArray(background) && background.length === 0 &&
        pending === false && snapshot?.activityVerified === true;
}
function appendRun(task, run) {
    const safeRun = sanitizeRun(run);
    if (!safeRun)
        return;
    task.history = [...(Array.isArray(task.history) ? task.history : []), safeRun].slice(-exports.MAX_HISTORY_PER_TASK);
}
/**
 * @returns {Promise<{
 *   status: string,
 *   reason?: string,
 *   result?: unknown,
 *   sessionID?: string,
 *   error?: unknown,
 *   promptId?: string,
 *   revision?: string
 * }>}
 */
async function runTask(task, deps, options = {}) {
    const busyPolicy = options.busyPolicy ?? task.busyPolicy ?? "queue";
    const now = Number.isFinite(options.now) ? options.now : Date.now();
    let snapshotFields = {};
    try {
        const snapshot = await deps.inspect(task.targetSessionID);
        if (!snapshot || snapshot.activityVerified !== true || !Array.isArray(snapshot.background) ||
            typeof snapshot.active !== "boolean" || typeof snapshot.pending !== "boolean") {
            appendRun(task, { at: now, status: "failed", reason: "activity-unverifiable", sessionID: task.targetSessionID });
            await deps.persist(task);
            return { status: "failed", reason: "activity-unverifiable" };
        }
        const idle = canEvaluate(snapshot);
        if (!idle && busyPolicy === "idle-only") {
            appendRun(task, { at: now, status: "skipped", reason: "session-not-idle", sessionID: task.targetSessionID });
            await deps.persist(task);
            return { status: "skipped-busy" };
        }
        // Resolve the prompt text after the idle-only gate and before sending,
        // so a skipped busy run neither dispatches nor pauses a dangling task.
        // An explicit message override (existing callers/tests) bypasses lookup.
        let message = options.message;
        if (message === undefined) {
            const resolved = await resolveTaskPrompt(task, deps.lookupPrompt);
            if (!resolved.ok) {
                appendRun(task, {
                    at: now, status: "paused", reason: resolved.reason,
                    sessionID: task.targetSessionID, promptId: resolved.promptId ?? task.promptRef?.promptId,
                });
                await deps.persist(task);
                return { status: "paused", reason: resolved.reason, promptId: resolved.promptId ?? task.promptRef?.promptId };
            }
            message = resolved.message;
            snapshotFields = { promptId: resolved.promptId, revision: resolved.revision };
        }
        if (deps.validateTarget) {
            const valid = await deps.validateTarget(task.targetSessionID);
            if (!valid)
                throw Object.assign(new Error("target session unavailable"), { code: "session-unavailable" });
        }
        const result = await deps.send(task, message ?? "", {
            delivery: !idle && busyPolicy === "queue" ? "queue" : "steer",
            destination: task.destination ?? "target",
        });
        appendRun(task, {
            at: now, status: "queued", reason: "accepted-by-session",
            sessionID: result?.sessionID ?? task.targetSessionID, ...snapshotFields,
        });
        await deps.persist(task);
        return { status: "queued", result, sessionID: result?.sessionID ?? task.targetSessionID, ...snapshotFields };
    }
    catch (error) {
        const unavailable = error?.code === "session-unavailable";
        appendRun(task, {
            at: now, status: "failed", reason: unavailable ? "session-unavailable" : "execution-error",
            sessionID: task.targetSessionID, ...snapshotFields,
        });
        await Promise.resolve(deps.persist(task)).catch(() => { });
        return { status: "failed", reason: unavailable ? "session-unavailable" : "execution-error", error, ...snapshotFields };
    }
}
function recoverTasks(tasks, now = Date.now()) {
    for (const task of tasks) {
        if (task.status !== "active" || !Number.isFinite(task.nextDueAt) || task.nextDueAt > now)
            continue;
        if (task.schedule?.type === "once") {
            task.status = "done";
            appendRun(task, { at: now, status: "skipped", reason: "missed-while-offline" });
        }
        else if (task.schedule?.type === "interval" && Number.isInteger(task.schedule.minutes)) {
            task.nextDueAt = intervalDueAt(task.nextDueAt, task.schedule.minutes * 60_000, now);
        }
    }
    return tasks;
}
function createTaskRunner({ read, write, execute, notify, }) {
    const inflight = new Set();
    let tickRunning = false;
    async function tick(now = Date.now()) {
        if (tickRunning)
            return;
        tickRunning = true;
        try {
            const tasks = read();
            let changed = false;
            const dueTasks = [];
            const previousDueAt = new Map();
            for (const task of tasks) {
                if (task.status !== "active" || !Number.isFinite(task.nextDueAt) || task.nextDueAt > now || inflight.has(task.id))
                    continue;
                inflight.add(task.id);
                dueTasks.push(task);
                changed = true;
                if (task.schedule?.type === "interval") {
                    previousDueAt.set(task, task.nextDueAt);
                    task.nextDueAt = intervalDueAt(task.nextDueAt, task.schedule.minutes * 60_000, now);
                }
            }
            if (changed) {
                try {
                    write(tasks);
                }
                catch (error) {
                    for (const task of dueTasks) {
                        const dueAt = previousDueAt.get(task);
                        if (dueAt !== undefined)
                            task.nextDueAt = dueAt;
                        inflight.delete(task.id);
                    }
                    throw error;
                }
            }
            for (const task of tasks) {
                if (!inflight.has(task.id))
                    continue;
                try {
                    const result = await execute(task);
                    // An execution may pause the task (e.g. dangling prompt reference);
                    // a paused one-time task stays paused for repair, not done.
                    if (task.schedule?.type === "once" && task.status === "active")
                        task.status = "done";
                    if (result?.status === "queued" || result?.status === "failed")
                        notify(task, result);
                    write(tasks);
                }
                finally {
                    inflight.delete(task.id);
                }
            }
        }
        finally {
            tickRunning = false;
        }
    }
    return { tick, isBusy: () => tickRunning || inflight.size > 0 };
}
