/**
 * Shared habit presentation model — owned by Platform Summary.
 *
 * Assembles labels and streak hierarchy once so Dashboard and Overview consume
 * the same presentation contract. Does not change engine calculations.
 *
 * Overview may extend with timelines, analytics, history, and visualizations.
 * Dashboard may extend with layout, Focus capacity overrides, and interactions.
 */

import type { HabitActivitySummary } from '@/lib/analytics/activity-summary'
import type { ConsistencyResult } from '@/lib/consistency'
import type { HabitHealthResult } from '@/lib/health'
import type { ArchetypeHealthScore } from '@/lib/health'
import type { AlternativeFulfillmentPresentation } from '@/lib/habits/alternative-fulfillment'
import type { ReadinessResult, ReadinessState } from '@/lib/readiness'
import { presentExpectationHealthStateLabel } from '@/lib/presentation/expectation-health-state-presentation'
import { presentHabitHealthStateLabel } from '@/lib/presentation/habit-health-state-presentation'
import { getArchetypePresentation } from '@/lib/presentation/archetype-presentation'
import {
  resolveHierarchicalStreakPresentation,
  resolveSharedStreakHierarchyPresentation,
  type HierarchicalStreakPresentation,
} from '@/lib/presentation/hierarchical-streak'
import { PRESENTATION_TERMINOLOGY } from '@/lib/presentation/terminology'
import type { ActivityArchetypeId } from './types'
import type { SharedCoachingSummary } from './shared-coaching'

const GENERIC_COACHING_LINES = new Set([
  'No urgent regressions flagged today.',
  'No major blockers detected this week.',
  'No major concerns — keep steady logging.',
  'Insufficient data for personalized coaching.',
  'Coaching unavailable for this archetype.',
  'Solid foundation — keep executing the plan.',
  'Continue logging activity.',
  'Build a consistent logging habit.',
])

const PLACEHOLDER_METRIC_VALUES = new Set([
  'No completions yet',
  'No data yet',
  'No data recorded yet',
  'No samples recorded yet',
])

const EMPTY_ACTIVITY_FOCUS_FALLBACK: Partial<Record<ActivityArchetypeId, string>> = {
  aim_training: 'Ready for your first session.',
  learning: 'Ready for your first study block.',
  water_intake: 'Log water to start tracking today.',
  sleep: 'Log sleep to start tracking tonight.',
  custom: 'Ready for your first checkoff.',
}

export function healthScoreColor(score: number): string {
  if (score >= 80) return '#16a34a'
  if (score >= 60) return '#2563eb'
  if (score >= 40) return '#d97706'
  return '#dc2626'
}

export function presentReadinessStateLabel(state: ReadinessState): string {
  switch (state) {
    case 'PEAK':
      return 'Peak'
    case 'READY':
      return 'Ready'
    case 'WARMING_UP':
      return 'Warming Up'
    case 'COLD':
      return 'Cold'
    case 'FATIGUED':
      return 'Fatigued'
    default:
      return 'Unknown'
  }
}

function isGenericCoachingLine(value: string | null | undefined): boolean {
  const trimmed = value?.trim()
  if (!trimmed) {
    return true
  }
  return GENERIC_COACHING_LINES.has(trimmed)
}

function habitHasSharedActivity(input: SharedHabitPresentationInput): boolean {
  const streak = input.activitySummary.currentStreak ?? 0
  const weekCount = input.activitySummary.weekCount ?? 0
  if (streak > 0 || weekCount > 0) {
    return true
  }
  return input.activitySummary.metrics.some((metric) => {
    if (PLACEHOLDER_METRIC_VALUES.has(metric.value)) {
      return false
    }
    if (metric.value === '0 days' || metric.value === '0') {
      return false
    }
    return true
  })
}

export type SharedHabitPresentationInput = {
  archetypeId: ActivityArchetypeId
  habitHealth: HabitHealthResult
  habitConsistency: ConsistencyResult
  habitReadiness: ReadinessResult
  health: ArchetypeHealthScore
  coaching: SharedCoachingSummary
  currentFormLabel: string
  currentFormDescription: string
  activitySummary: HabitActivitySummary
  alternativeFulfillment?: AlternativeFulfillmentPresentation
}

/**
 * Authoritative shared presentation for Dashboard + Overview consumption.
 * Calendar years/months are not included (blocked on streak start dates).
 */
export type SharedHabitPresentation = {
  healthScore: number
  healthScoreColor: string
  healthStateLabel: string
  consistencyRatePercent: number
  consistencyRateLabel: string
  habitDayLabel: string | null
  formLabel: string
  formDescription: string
  /** Canonical solo / Active streak hierarchy. */
  streak: HierarchicalStreakPresentation
  /**
   * AF Shared Streak hierarchy when contribution exists on Platform Summary.
   * Qualified concept — separate from solo streak.
   */
  sharedStreak: HierarchicalStreakPresentation | null
  sharedStreakLabel: string | null
  /** Coaching focus line suitable for shared card/hero focus. */
  focusLine: string | null
  coachingPrimarySummary: string | null
  coachingFocus: string | null
  readinessScore: number
  readinessStateLabel: string
}

export function buildSharedHabitPresentation(
  input: SharedHabitPresentationInput
): SharedHabitPresentation {
  const consistencyRatePercent = Math.round(
    (input.habitConsistency.attendanceRate30d ?? 0) * 100
  )
  const expectationState = input.habitHealth.expectationEvaluation?.state
  const habitDayLabel = expectationState
    ? presentExpectationHealthStateLabel(expectationState)
    : null

  const streak = resolveHierarchicalStreakPresentation({
    consistencyStreak: input.habitConsistency.consistencyStreak,
    activeStreak: input.habitConsistency.currentStreak,
  })

  const contribution = input.alternativeFulfillment?.streakContribution
  const sharedStreak =
    contribution && typeof contribution.sharedStreakDays === 'number'
      ? resolveSharedStreakHierarchyPresentation({
          sharedStreakLength: contribution.sharedStreakDays,
          periodUnit: contribution.periodUnit === 'week' ? 'week' : 'day',
        })
      : null

  const coachingFocusRaw = input.coaching.focus?.trim() || null
  const usableFocus =
    coachingFocusRaw && !isGenericCoachingLine(coachingFocusRaw) ? coachingFocusRaw : null
  const copy = getArchetypePresentation(input.archetypeId)
  const focusLine =
    usableFocus ??
    (!habitHasSharedActivity(input)
      ? (copy.focusFallback ?? EMPTY_ACTIVITY_FOCUS_FALLBACK[input.archetypeId] ?? null)
      : null)

  const coachingPrimarySummary = input.coaching.primarySummary?.trim() || null

  // Canonical Health score from habitHealth — never re-derive from legacy projection.
  const healthScore = input.habitHealth.healthScore

  return {
    healthScore,
    healthScoreColor: healthScoreColor(healthScore),
    healthStateLabel: presentHabitHealthStateLabel(input.habitHealth.healthState),
    consistencyRatePercent,
    consistencyRateLabel: `${consistencyRatePercent}%`,
    habitDayLabel,
    formLabel: input.currentFormLabel,
    formDescription: input.currentFormDescription,
    streak,
    sharedStreak,
    sharedStreakLabel: sharedStreak ? PRESENTATION_TERMINOLOGY.sharedStreak : null,
    focusLine,
    coachingPrimarySummary,
    coachingFocus: coachingFocusRaw,
    readinessScore: input.habitReadiness.readinessScore ?? 0,
    readinessStateLabel: presentReadinessStateLabel(
      input.habitReadiness.readinessState ?? 'COLD'
    ),
  }
}

/** Attach / refresh shared presentation on a Platform Summary object. */
export function withSharedHabitPresentation<T extends SharedHabitPresentationInput>(
  summary: T
): T & { sharedPresentation: SharedHabitPresentation } {
  return {
    ...summary,
    sharedPresentation: buildSharedHabitPresentation(summary),
  }
}
