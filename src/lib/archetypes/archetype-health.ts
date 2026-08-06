/**
 * @deprecated Legacy path — use `@/lib/health` adapters and `evaluateHabitHealth`.
 * Re-exports preserved for backward-compatible imports during Phase 2B migration.
 *
 * Spec: docs/architecture/system-specifications/habit-health.md
 */
export type {
  ArchetypeHealthScore,
  ArchetypeHealthScoreWithMeta,
  HealthDimension,
} from '@/lib/health'

export {
  clampHealthScore,
  computeOverallHealthScore,
  toArchetypeHealthScore,
} from '@/lib/health'
