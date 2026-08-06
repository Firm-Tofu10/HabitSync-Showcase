import type { TrendSeries } from '@/lib/visualization'

export type TrendRow = Record<string, number | string | null>

/**
 * Merge a TrendSeries' lines into row-oriented data keyed by x, suitable for
 * Recharts. Presentation reshaping only — values are copied verbatim.
 */
export function mergeTrendRows(model: TrendSeries): {
  rows: TrendRow[]
  lineKeys: { id: string; label: string }[]
} {
  const map = new Map<string, TrendRow>()
  for (const line of model.lines) {
    for (const point of line.points) {
      const row = map.get(point.x) ?? { x: point.x }
      row[line.id] = point.y
      map.set(point.x, row)
    }
  }
  const rows = [...map.values()].sort((a, b) =>
    String(a.x).localeCompare(String(b.x))
  )
  const lineKeys = model.lines.map((line) => ({ id: line.id, label: line.label }))
  return { rows, lineKeys }
}

/** True when a trend model has no plottable points. */
export function trendIsEmpty(model: TrendSeries): boolean {
  return (
    model.empty === true ||
    model.lines.every((line) =>
      line.points.every((point) => point.y === null || point.y === undefined)
    )
  )
}

/** Shorten an ISO date (yyyy-mm-dd) to a compact axis tick (mm/dd). */
export function shortDateTick(value: string | number): string {
  const raw = String(value)
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
    return `${raw.slice(5, 7)}/${raw.slice(8, 10)}`
  }
  return raw
}
