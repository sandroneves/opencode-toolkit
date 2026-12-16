const UNITS = ["B", "KiB", "MiB", "GiB", "TiB"] as const

/** Human-readable byte size with binary units, e.g. `1.5 MiB`. Deterministic for tests. */
export function formatStorageBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B"
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024
    unit += 1
  }
  const text = value >= 100 ? String(Math.round(value)) : value.toFixed(1).replace(/\.0$/, "")
  return `${text} ${UNITS[unit]}`
}
