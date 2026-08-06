/** Visualization utility helpers — pure formatting/aggregation, no analytics. */
export { mapTrendDirection, mapUpFlatDown, mapConfidence } from './trend'
export { clamp01, normalizeIntensity, roundTo, safeMax } from './number'
export {
  parseISODate,
  toISODate,
  addDays,
  diffInDays,
  weekdayMonday0,
  countByDate,
  sumByDate,
  WEEKDAY_LABELS_MONDAY_FIRST,
} from './date'
