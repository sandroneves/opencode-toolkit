const isTimestamp = (value) => typeof value === "number" && Number.isFinite(value)

function parseResetSnapshot(raw) {
  if (raw === null || raw === undefined) return {}
  try {
    const value = typeof raw === "string" ? JSON.parse(raw) : raw
    if (!value || typeof value !== "object" || Array.isArray(value)) return {}
    const snapshot = Object.create(null)
    for (const [accountID, entry] of Object.entries(value)) {
      if (!accountID || accountID === "__proto__" || !entry || typeof entry !== "object" || Array.isArray(entry)) continue
      const windows = {}
      if (isTimestamp(entry.primary)) windows.primary = entry.primary
      if (isTimestamp(entry.secondary)) windows.secondary = entry.secondary
      if (windows.primary !== undefined || windows.secondary !== undefined) snapshot[accountID] = windows
    }
    return snapshot
  } catch {
    return {}
  }
}

function findResetEvents(previous, accounts) {
  const events = []
  for (const account of accounts) {
    if (!account?.ok || account.fetchedAt === undefined || !Number.isFinite(account.fetchedAt)) continue
    const old = previous[account.id]
    if (!old) continue
    for (const [window, reset] of [
      ["primary", account.primary],
      ["secondary", account.secondary],
    ]) {
      const previousReset = old[window]
      const currentReset = reset?.resetAt
      if (
        isTimestamp(previousReset)
        && isTimestamp(currentReset)
        && currentReset !== previousReset
        && previousReset < account.fetchedAt
        && currentReset > account.fetchedAt
      ) {
        events.push({ accountID: account.id, window })
      }
    }
  }
  return events
}

function resetSnapshot(accounts, previous = {}) {
  const snapshot = Object.create(null)
  for (const account of accounts) {
    if (!account?.id || account.id === "__proto__") continue
    const old = previous[account.id] || {}
    const primary = isTimestamp(account.primary?.resetAt) ? account.primary.resetAt
      : isTimestamp(old.primary) ? old.primary : undefined
    const secondary = isTimestamp(account.secondary?.resetAt) ? account.secondary.resetAt
      : isTimestamp(old.secondary) ? old.secondary : undefined
    if (primary !== undefined || secondary !== undefined) {
      snapshot[account.id] = {
        ...(primary === undefined ? {} : { primary }),
        ...(secondary === undefined ? {} : { secondary }),
      }
    }
  }
  return snapshot
}

module.exports = { findResetEvents, parseResetSnapshot, resetSnapshot }
