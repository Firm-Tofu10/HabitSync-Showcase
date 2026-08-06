import type { DailyCoachingSummary } from '@/lib/analytics/daily-coaching-summary'
import type { CoachingExplainabilityPlan } from '@/lib/analytics/coaching-explainability/types'
import type { CoachingPrescriptionPlan } from '@/lib/analytics/coaching-prescription/types'
import type { ConsistencyStreakResult } from '@/lib/consistency'
import { presentHabitHealthStateLabel } from '@/lib/presentation/habit-health-state-presentation'
import {
  resolveCanonicalOrActiveStreak,
  resolveHierarchicalStreakPresentation,
} from '@/lib/presentation/hierarchical-streak'

import type { HabitCoachingSignals } from '../types'

export const EMPTY_PRESCRIPTION_PLAN: CoachingPrescriptionPlan = {
  prescribedRecommendations: [],
  sessionSequence: [],
}

/**
 * Thin adapter — coaching win copy uses canonical compactLabel so narration
 * cannot drift from HierarchicalStreakSummary.
 */
function resolveNarrativeStreak(input: {
  activeStreak: number
  consistencyStreak?: ConsistencyStreakResult
  adoptCanonicalConsistencyNarrative?: boolean
}): { value: number; label: string } {
  const consistencyStreak =
    input.adoptCanonicalConsistencyNarrative && input.consistencyStreak
      ? input.consistencyStreak
      : undefined
  const presentation = resolveHierarchicalStreakPresentation({
    consistencyStreak,
    activeStreak: input.activeStreak,
  })
  return {
    value: resolveCanonicalOrActiveStreak({
      consistencyStreak,
      activeStreak: input.activeStreak,
    }),
    label: presentation.compactLabel,
  }
}

/**
 * Canonical expectation-completion win text (Consistency Contract § Streak
 * Philosophy / Overachievement) — surfaces `currentWindowSatisfied` and, when
 * evidence exceeds the target, the overachievement count already computed by
 * the engine. Additive: only produced when the caller opts in and the engine
 * evaluated a canonical Streak for this habit.
 */
function buildExpectationCompletionWin(
  archetypeLabel: string,
  consistencyStreak: ConsistencyStreakResult
): string | null {
  if (!consistencyStreak.currentWindowSatisfied) {
    return null
  }

  const { frequency, currentWindowProgressCount, targetCount } = consistencyStreak
  const overachieved = currentWindowProgressCount > targetCount

  return overachieved
    ? `${archetypeLabel}'s ${frequency} commitment is fulfilled (${currentWindowProgressCount}/${targetCount}) — the extra is valuable evidence, not required.`
    : `${archetypeLabel}'s ${frequency} commitment is already fulfilled for this window.`
}

/**
 * Progress concern when the current expectation window is not yet satisfied —
 * reuses the engine's progress/target counts rather than inventing a new
 * threshold. Only emitted when the caller opts into canonical narration.
 */
function buildExpectationProgressConcern(
  archetypeLabel: string,
  consistencyStreak: ConsistencyStreakResult
): string | null {
  if (consistencyStreak.currentWindowSatisfied) {
    return null
  }

  const { frequency, currentWindowProgressCount, targetCount } = consistencyStreak
  return `${archetypeLabel}'s ${frequency} commitment is ${currentWindowProgressCount}/${targetCount} — still needs attention.`
}

/**
 * Vacation continuity note — Consistency Contract § Vacation: paused windows
 * preserve streak continuity without fabricating completion. Surfaces the
 * engine's `vacationWindowsExcluded` count only when vacation actually
 * affected the timeline.
 */
function buildVacationContinuityWin(
  consistencyStreak: ConsistencyStreakResult
): string | null {
  if (consistencyStreak.vacationWindowsExcluded <= 0) {
    return null
  }
  const n = consistencyStreak.vacationWindowsExcluded
  return `Streak continuity preserved across ${n} vacation ${n === 1 ? 'window' : 'windows'}.`
}

function buildPrimarySummary(input: {
  archetypeLabel: string
  attendancePct: number
  readinessState: string
  consistencyStreak: ConsistencyStreakResult | undefined
}): string {
  const readiness = input.readinessState.toLowerCase().replace('_', ' ')
  if (!input.consistencyStreak) {
    return `${input.archetypeLabel}: ${input.attendancePct}% monthly attendance, readiness ${readiness}.`
  }

  const { currentWindowSatisfied, currentWindowProgressCount, targetCount, frequency } =
    input.consistencyStreak
  const windowPhrase = currentWindowSatisfied
    ? `${frequency} window fulfilled`
    : `${frequency} window ${currentWindowProgressCount}/${targetCount}`

  return `${input.archetypeLabel}: ${input.attendancePct}% monthly attendance, ${windowPhrase}, readiness ${readiness}.`
}

export function buildLifestyleDailySummary(input: {
  referenceDate: string
  signals: HabitCoachingSignals
  archetypeLabel: string
  focusByIntent: Record<
    HabitCoachingSignals['trainingIntent']['intent'],
    string
  >
  /**
   * Opt-in additive enrichment (Initiative 2B/2F) — narrates canonical
   * opportunity streak + expectation completion (`consistencyStreak`).
   * Learning and Water opt in; Checkoff remains deferred (omit/false leaves
   * Active Streak-only narration unchanged).
   */
  adoptCanonicalConsistencyNarrative?: boolean
}): DailyCoachingSummary {
  const {
    signals,
    referenceDate,
    archetypeLabel,
    focusByIntent,
    adoptCanonicalConsistencyNarrative,
  } = input
  const attendancePct = Math.round(signals.consistency.attendanceRate30d * 100)
  const consistencyStreak = adoptCanonicalConsistencyNarrative
    ? signals.consistency.consistencyStreak
    : undefined
  const narrativeStreak = resolveNarrativeStreak({
    activeStreak: signals.consistency.currentStreak,
    consistencyStreak: signals.consistency.consistencyStreak,
    adoptCanonicalConsistencyNarrative,
  })
  const wins: string[] = []
  const concerns: string[] = []

  if (signals.health.healthState === 'THRIVING' || signals.health.healthState === 'STABLE') {
    wins.push(
      `${archetypeLabel} habit health is ${presentHabitHealthStateLabel(signals.health.healthState).toLowerCase()}.`
    )
  }

  if (narrativeStreak.value >= 3) {
    wins.push(`Current streak: ${narrativeStreak.label}.`)
  }

  if (consistencyStreak) {
    const completionWin = buildExpectationCompletionWin(archetypeLabel, consistencyStreak)
    if (completionWin) {
      wins.push(completionWin)
    }

    const vacationWin = buildVacationContinuityWin(consistencyStreak)
    if (vacationWin) {
      wins.push(vacationWin)
    }

    const progressConcern = buildExpectationProgressConcern(archetypeLabel, consistencyStreak)
    if (progressConcern) {
      concerns.push(progressConcern)
    }
  }

  if (signals.readiness.readinessState === 'COLD' || signals.readiness.readinessState === 'FATIGUED') {
    concerns.push(
      `Session readiness is ${signals.readiness.readinessState.toLowerCase().replace('_', ' ')} — ease into today's plan.`
    )
  }

  if (signals.health.healthState === 'AT_RISK' || signals.health.healthState === 'DECLINING') {
    concerns.push(
      `Habit health is ${presentHabitHealthStateLabel(signals.health.healthState).toLowerCase()}.`
    )
  }

  if (signals.consistency.attendanceRate30d < 0.5) {
    concerns.push(`30-day attendance is ${attendancePct}% — consistency needs attention.`)
  }

  return {
    date: referenceDate,
    primarySummary: buildPrimarySummary({
      archetypeLabel,
      attendancePct,
      readinessState: signals.readiness.readinessState,
      consistencyStreak,
    }),
    todaysWins: wins,
    todaysConcerns: concerns,
    recommendedFocus: focusByIntent[signals.trainingIntent.intent],
    notableImprovements: [],
    notableRegressions: [],
  }
}

export function buildLifestyleExplainability(
  signals: HabitCoachingSignals,
  options?: { adoptCanonicalConsistencyNarrative?: boolean }
): CoachingExplainabilityPlan {
  const consistencyStreak = options?.adoptCanonicalConsistencyNarrative
    ? signals.consistency.consistencyStreak
    : undefined

  const headlineReasons = [
    `Intent: ${signals.trainingIntent.intent}`,
    `Readiness: ${signals.readiness.readinessState}`,
    `Health: ${presentHabitHealthStateLabel(signals.health.healthState)}`,
  ]

  if (consistencyStreak) {
    headlineReasons.push(
      `Consistency: ${consistencyStreak.currentStreak}-window ${consistencyStreak.frequency} streak, ${
        consistencyStreak.currentWindowSatisfied ? 'window satisfied' : 'window not yet satisfied'
      } (${consistencyStreak.currentWindowProgressCount}/${consistencyStreak.targetCount})`
    )
    if (consistencyStreak.vacationWindowsExcluded > 0) {
      headlineReasons.push(
        `Vacation: ${consistencyStreak.vacationWindowsExcluded} window(s) excluded from streak`
      )
    }
  }

  return {
    intent: signals.trainingIntent.intent,
    explanations: [],
    headlineReasons,
  }
}
