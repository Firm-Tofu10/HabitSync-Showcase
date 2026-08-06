import type { HabitHealthResult } from './types'

/**
 * Legacy dashboard dimension shape — derived from spec-compliant Health result.
 * Dimension names preserved for API stability; semantics map to Health components.
 *
 * @see docs/architecture/system-specifications/habit-health.md
 */
export type HealthDimension =
  | 'consistency'
  | 'momentum'
  | 'followThrough'
  | 'volume'
  | 'recovery'

export type ArchetypeHealthScore = {
  overallScore: number
  consistency: number
  momentum: number
  followThrough: number
  volume: number
  recovery: number
}

export type ArchetypeHealthScoreWithMeta = ArchetypeHealthScore & {
  archetypeId: HabitHealthResult['archetypeId']
}

export function clampHealthScore(value: number): number {
  return Math.round(Math.max(0, Math.min(100, value)))
}

function findComponentScore(result: HabitHealthResult, id: string): number {
  const component = result.evidence.components.find((entry) => entry.id === id)
  return clampHealthScore(component?.rawValue ?? 0)
}

/**
 * Maps {@link HabitHealthResult} to legacy {@link ArchetypeHealthScore} for dashboard consumers.
 *
 * Mapping (not legacy violations):
 * - consistency → long-term consistency component
 * - momentum → stability (pattern steadiness; not performance trend)
 * - followThrough → frequency adherence (behavioral rhythm; not coaching follow-through)
 * - volume → 30d completion rate
 * - recovery → gap-based recovery component
 */
export function toArchetypeHealthScore(result: HabitHealthResult): ArchetypeHealthScore {
  const completion30d = Math.round(
    Number(result.evidence.inputsSummary.completionRate30d ?? 0) * 100
  )

  return {
    overallScore: result.healthScore,
    consistency: findComponentScore(result, 'consistency_90d'),
    momentum: result.stability,
    followThrough: findComponentScore(result, 'frequency_adherence'),
    volume: clampHealthScore(completion30d),
    recovery: findComponentScore(result, 'recovery'),
  }
}

export function computeOverallHealthScore(
  dimensions: Omit<ArchetypeHealthScore, 'overallScore'>
): number {
  const overall =
    dimensions.consistency * 0.2 +
    dimensions.momentum * 0.2 +
    dimensions.followThrough * 0.2 +
    dimensions.volume * 0.2 +
    dimensions.recovery * 0.2

  return clampHealthScore(overall)
}
