/**
 * Expectation-aware status messaging (Initiative 2C).
 *
 * Presentation-only — consumes Consistency Engine / Health / Alternative
 * Fulfillment outputs already on the platform summary. Does not recompute
 * satisfaction, streaks, or vacation state.
 *
 * Prefer canonical `consistencyStreak` fields; fall back to Health evaluation
 * or Alternative Fulfillment progress when the engine did not compute a
 * window-based Streak for this habit.
 */
import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import type { ConsistencyStreakResult } from '@/lib/consistency'
import type { HabitExpectation } from '@/lib/habits/habit-expectation'

import { PRESENTATION_TERMINOLOGY } from './terminology'

export type ExpectationProgressNarration = {
  progressCount: number
  targetCount: number
  /** Product-facing cadence word: daily / weekly / monthly / shared / period. */
  cadenceLabel: string
  source: 'canonical' | 'health' | 'alternative'
  currentWindowSatisfied: boolean
  vacationWindowsExcluded: number
}

function frequencyToCadenceLabel(
  frequency: ConsistencyStreakResult['frequency'] | HabitExpectation['frequency'] | 'shared' | 'period'
): string {
  switch (frequency) {
    case 'daily':
      return 'daily'
    case 'weekly':
    case 'workdays':
      return 'weekly'
    case 'monthly':
      return 'monthly'
    case 'shared':
      return 'shared'
    default:
      return 'period'
  }
}

/**
 * Resolves progress/target for narration from the richest available signal.
 * Returns null when no trustworthy counts exist — callers keep legacy copy.
 */
export function resolveExpectationProgressNarration(
  summary: HabitPlatformSummary
): ExpectationProgressNarration | null {
  const consistencyStreak = summary.habitConsistency?.consistencyStreak
  if (consistencyStreak && consistencyStreak.targetCount > 0) {
    return {
      progressCount: consistencyStreak.currentWindowProgressCount,
      targetCount: consistencyStreak.targetCount,
      cadenceLabel: frequencyToCadenceLabel(consistencyStreak.frequency),
      source: 'canonical',
      currentWindowSatisfied: consistencyStreak.currentWindowSatisfied,
      vacationWindowsExcluded: consistencyStreak.vacationWindowsExcluded,
    }
  }

  const alternative = summary.alternativeFulfillment
  if (alternative && alternative.targetCount > 0) {
    return {
      progressCount: alternative.clusterProgress,
      targetCount: alternative.targetCount,
      cadenceLabel: 'shared',
      source: 'alternative',
      currentWindowSatisfied: Boolean(alternative.satisfied),
      vacationWindowsExcluded: 0,
    }
  }

  const evaluation = summary.habitHealth?.expectationEvaluation
  if (evaluation && evaluation.targetCount > 0) {
    return {
      progressCount: evaluation.progressCount,
      targetCount: evaluation.targetCount,
      cadenceLabel: evaluation.useWeeklyCadence ? 'weekly' : 'period',
      source: 'health',
      currentWindowSatisfied: evaluation.state === 'satisfied',
      vacationWindowsExcluded: 0,
    }
  }

  return null
}

function formatProgressRatio(progress: ExpectationProgressNarration): string {
  return `${progress.progressCount}/${progress.targetCount}`
}

function capitalize(value: string): string {
  return value.length === 0 ? value : `${value[0]!.toUpperCase()}${value.slice(1)}`
}

function vacationContinuityClause(vacationWindowsExcluded: number): string | null {
  if (vacationWindowsExcluded <= 0) {
    return null
  }
  const unit = vacationWindowsExcluded === 1 ? 'window' : 'windows'
  return `Streak continuity preserved across ${vacationWindowsExcluded} vacation ${unit}.`
}

/** Short chip / badge when a period expectation is met without logging today. */
export function presentFulfilledExpectationBadge(
  progress: ExpectationProgressNarration | null,
  fallbackFrequency?: HabitExpectation['frequency']
): string {
  if (progress) {
    return `${capitalize(progress.cadenceLabel)} expectation fulfilled`
  }
  if (fallbackFrequency === 'weekly' || fallbackFrequency === 'workdays') {
    return PRESENTATION_TERMINOLOGY.weeklyGoalMet
  }
  return PRESENTATION_TERMINOLOGY.completedToday
}

/** Primary status title for Checkoff period-met (obligation without local answer). */
export function presentFulfilledExpectationTitle(
  progress: ExpectationProgressNarration | null,
  fallbackFrequency?: HabitExpectation['frequency']
): string {
  if (progress) {
    return `${capitalize(progress.cadenceLabel)} expectation fulfilled (${formatProgressRatio(progress)})`
  }
  if (fallbackFrequency === 'weekly' || fallbackFrequency === 'workdays') {
    return PRESENTATION_TERMINOLOGY.weeklyGoalMet
  }
  return PRESENTATION_TERMINOLOGY.completedToday
}

/** Detail line under Checkoff period-met status. */
export function presentFulfilledExpectationDetail(
  progress: ExpectationProgressNarration | null
): string {
  const base =
    "This Habit Day's Focus obligation is already fulfilled for the current expectation window. Same state as Completed Today on the Dashboard."
  const vacation = progress ? vacationContinuityClause(progress.vacationWindowsExcluded) : null
  return vacation ? `${base} ${vacation}` : base
}

/** Page description for Checkoff period-met. */
export function presentFulfilledExpectationPageDescription(
  progress: ExpectationProgressNarration | null,
  fallbackFrequency?: HabitExpectation['frequency']
): string {
  const title = presentFulfilledExpectationTitle(progress, fallbackFrequency)
  return `${title} — no further action required today.`
}

/**
 * Remaining Focus recommendation line — enriches categorical reasons with
 * expectation progress when counts are available. Preserves the reason's
 * intent (priority / grouping); only improves what is said.
 */
export function presentExpectationAwareFocusRecommendation(input: {
  reason: string
  categoricalRecommendation: string
  summary: HabitPlatformSummary
}): string {
  const progress = resolveExpectationProgressNarration(input.summary)

  if (!progress || progress.currentWindowSatisfied) {
    return input.categoricalRecommendation
  }

  const ratio = formatProgressRatio(progress)

  switch (input.reason) {
    case 'expected_today':
      return `${capitalize(progress.cadenceLabel)} expectation ${ratio} — highest remaining value.`
    case 'high_priority':
      return `High-priority expectation — ${ratio} this ${progress.cadenceLabel === 'daily' ? 'day' : progress.cadenceLabel === 'shared' ? 'window' : 'week'}.`
    case 'alternative_fulfillment': {
      // Keep cluster label from categorical text when present ("Podcasts / Audiobooks — …").
      const dashIndex = input.categoricalRecommendation.indexOf(' — ')
      const label =
        dashIndex > 0
          ? input.categoricalRecommendation.slice(0, dashIndex)
          : 'Shared fulfillment cluster'
      return `${label} — shared target ${ratio}.`
    }
    case 'deliberate_practice':
      return `Deliberate practice — ${progress.cadenceLabel} expectation ${ratio}.`
    case 'maintenance':
      return `Maintenance habit — ${progress.cadenceLabel} expectation ${ratio}.`
    case 'goal_support':
      return `Supports an active goal — ${progress.cadenceLabel} expectation ${ratio}.`
    default:
      // completion_group / equivalent_remaining keep categorical wording;
      // append progress only when we have a clear shared window.
      if (progress.source === 'canonical' || progress.source === 'health') {
        return `${input.categoricalRecommendation} (${ratio} this ${progress.cadenceLabel === 'daily' ? 'day' : 'window'}).`
      }
      return input.categoricalRecommendation
  }
}

/**
 * Optional section reason — period/AF already met.
 * Presentation Language Contract: keep section title Optional; reason only here.
 */
export function presentAlreadySatisfiedOptionalRecommendation(
  summary: HabitPlatformSummary
): string {
  const progress = resolveExpectationProgressNarration(summary)
  const viaNames = summary.alternativeFulfillment?.contributors
    ?.map((contributor) => contributor.habitName.trim())
    .filter(Boolean)

  if (summary.alternativeFulfillment?.satisfied) {
    if (viaNames && viaNames.length > 0) {
      return `Completed via ${viaNames.join(' / ')}`
    }
    return PRESENTATION_TERMINOLOGY.alreadyDoneForThisPeriod
  }

  if (progress?.currentWindowSatisfied) {
    const vacation = vacationContinuityClause(progress.vacationWindowsExcluded)
    const base = `${PRESENTATION_TERMINOLOGY.alreadyDoneForThisPeriod} (${formatProgressRatio(progress)})`
    return vacation ? `${base} ${vacation}` : base
  }

  return PRESENTATION_TERMINOLOGY.alreadyDoneForThisPeriod
}

/**
 * Vacation Optional recommendation — Capacity continuity contract (streak preserved).
 */
export function presentVacationOptionalRecommendation(): string {
  return PRESENTATION_TERMINOLOGY.expectationsPausedStreakPreserved
}
