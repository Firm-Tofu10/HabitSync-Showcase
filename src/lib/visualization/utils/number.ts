/** Clamp a value into the [0, 1] range. */
export function clamp01(value: number): number {
  if (Number.isNaN(value)) {
    return 0
  }
  return Math.min(1, Math.max(0, value))
}

/**
 * Normalize a raw value into a 0..1 intensity relative to a max.
 * Returns 0 when max is 0 or invalid — presentation only.
 */
export function normalizeIntensity(value: number, max: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0) {
    return 0
  }
  return clamp01(value / max)
}

/** Round to a fixed number of decimals without changing units. */
export function roundTo(value: number, decimals = 0): number {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

/** Max of finite numbers, or 0 when none are finite. */
export function safeMax(values: number[]): number {
  const finite = values.filter((value) => Number.isFinite(value))
  return finite.length > 0 ? Math.max(...finite) : 0
}
