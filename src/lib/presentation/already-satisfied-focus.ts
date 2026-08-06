import type { FocusRecommendation, TodaysFocusPresentation } from '@/lib/focus'
import { resolveHabitExpectation } from '@/lib/habits/habit-expectation-defaults'
import type { DashboardNavigableSummary } from '@/lib/presentation/dashboard-portfolio-groups'
import { hasDashboardLoggedToday } from '@/lib/presentation/dashboard-portfolio-groups'
import { hasHabitDayNotTodayAnswer } from '@/lib/presentation/habit-day-not-today'
import {
  resolveHabitDayRequirementEvaluation,
  hasHabitDayRequirementsComplete,
  type HabitDayRequirementPresentationContext,
} from '@/lib/presentation/habit-day-requirement-presentation'
import {
  isExpectationWindowSatisfied,
  resolveCanonicalWindowSatisfaction,
} from '@/lib/habits/habit-expectation-progress'
import {
  presentAlreadySatisfiedOptionalRecommendation,
  presentVacationOptionalRecommendation,
} from '@/lib/presentation/expectation-status-messaging'

/**
 * Alpha UX prototype — presentation-only "Already Satisfied (Optional)" tier.
 *
 * C7 Stage 3B: Habit Day completion comes from Requirement Evaluation (via Focus
 * Completed Today + direct RE reads). Period-met Optional grouping consumes RE
 * `not_applicable` so weekly-only habits are not stuck in Remaining Focus.
 */

export type AlreadySatisfiedFocusPartition = {
  /** Remaining after Optional reclassification (preview + overflow order preserved by caller). */
  remainingIds: ReadonlySet<string>
  /**
   * Habit Day Requirement Evaluation complete — typically Focus Completed Today
   * (and AF representatives Focus already selected).
   */
  completedToday: FocusRecommendation[]
  /**
   * Period/AF already met with no Habit Day obligation left — optional logging.
   * Empty → section must not render.
   */
  alreadySatisfied: FocusRecommendation[]
}

function isExpectationPeriodMet(summary: FocusRecommendation['navigable']['summary']): boolean {
  const canonical = resolveCanonicalWindowSatisfaction(summary.habitConsistency ?? {})
  if (canonical !== undefined) {
    return canonical
  }

  const evaluation = summary.habitHealth?.expectationEvaluation
  if (!evaluation) {
    return false
  }
  if (evaluation.state === 'satisfied') {
    return true
  }
  return (
    evaluation.targetCount > 0 &&
    isExpectationWindowSatisfied(evaluation.progressCount, evaluation.targetCount)
  )
}

function isAlreadySatisfiedOptionalSignal(
  summary: FocusRecommendation['navigable']['summary']
): boolean {
  if (summary.alternativeFulfillment?.satisfied) {
    return true
  }
  return isExpectationPeriodMet(summary)
}

function toRecommendationFromNavigable(
  navigable: DashboardNavigableSummary,
  options: { priority?: number; vacationPaused?: boolean } = {}
): FocusRecommendation {
  return {
    habitId: navigable.summary.habitId,
    navigable,
    priority: options.priority ?? 0,
    reason: 'maintenance',
    recommendation: options.vacationPaused
      ? presentVacationOptionalRecommendation()
      : presentAlreadySatisfiedOptionalRecommendation(navigable.summary),
    alternativeFulfillment: navigable.summary.alternativeFulfillment
      ? {
          clusterLabel: navigable.summary.alternativeFulfillment.clusterLabel,
          clusterProgress: navigable.summary.alternativeFulfillment.clusterProgress,
          targetCount: navigable.summary.alternativeFulfillment.targetCount,
          contributors: navigable.summary.alternativeFulfillment.contributors.map(
            (contributor) => ({
              habitId: contributor.habitId,
              habitName: contributor.habitName,
              count: contributor.individualProgress,
            })
          ),
        }
      : undefined,
  }
}

/**
 * Apply partition `remainingIds` to the Focus remaining queue (preview + overflow).
 * Preserves Focus Engine order; does not re-rank or recompute membership.
 * Dashboard Remaining Focus must use this — never the raw Focus remaining list —
 * once Optional reclassification has run.
 */
export function filterRemainingFocusQueueByPartitionIds(
  queue: readonly FocusRecommendation[],
  remainingIds: ReadonlySet<string>
): FocusRecommendation[] {
  return queue.filter((item) => remainingIds.has(item.habitId))
}

/**
 * Partition Focus presentation for Remaining / Completed / Optional.
 *
 * Selection rules (presentation only — satisfaction from RE / Focus / period signals):
 * - Remaining: Focus remaining minus Optional reclassification (`remainingIds`)
 * - Completed Today: Habit Day RE complete (Focus Completed Today + RE)
 * - Already Satisfied: period/AF met, no Habit Day inventory obligation (incl. RE not_applicable)
 *
 * Each habit appears in at most one section. Callers must filter the Remaining
 * queue with {@link filterRemainingFocusQueueByPartitionIds}.
 */
export function presentAlreadySatisfiedFocusPartition(input: {
  presentation: TodaysFocusPresentation
  navigableSummaries: readonly DashboardNavigableSummary[]
  referenceDate: string
  /**
   * Presentation-only vacation Optional habits (capacity-paused).
   * Surfaced in the same Optional section as Already Satisfied.
   */
  vacationOptionalNavigable?: readonly DashboardNavigableSummary[]
  /**
   * Habit rows supply configured expectations for Habit Day RE.
   * Without these, name-default frequencies can misclassify weekly habits
   * (e.g. "Podcasts") as daily and trap period-met work in Remaining.
   */
  habits?: readonly { id: string; name: string; archetype_config?: unknown }[]
}): AlreadySatisfiedFocusPartition {
  const remainingQueue = [
    ...input.presentation.remaining,
    ...(input.presentation.remainingOverflow ?? []),
  ]
  const remainingIds = new Set(remainingQueue.map((item) => item.habitId))
  const focusCompletedIds = new Set(input.presentation.completedToday.map((item) => item.habitId))
  const planningIds = new Set(
    input.presentation.needsPlanningNextPeriod.map((item) => item.habitId)
  )
  const vacationOptionalIds = new Set(
    (input.vacationOptionalNavigable ?? []).map((item) => item.summary.habitId)
  )
  const habitById = new Map((input.habits ?? []).map((habit) => [habit.id, habit]))

  const requirementContextFor = (
    habitId: string,
    habitName: string
  ): HabitDayRequirementPresentationContext => {
    const habit = habitById.get(habitId)
    if (!habit) {
      return {}
    }
    return {
      expectation: resolveHabitExpectation(habit.archetype_config, habit.name || habitName),
      archetypeConfig: habit.archetype_config,
    }
  }

  const recommendationById = new Map<string, FocusRecommendation>()
  for (const item of remainingQueue) {
    recommendationById.set(item.habitId, item)
  }
  for (const item of input.presentation.completedToday) {
    recommendationById.set(item.habitId, item)
  }
  for (const navigable of input.navigableSummaries) {
    if (!recommendationById.has(navigable.summary.habitId)) {
      recommendationById.set(
        navigable.summary.habitId,
        toRecommendationFromNavigable(navigable)
      )
    }
  }
  for (const navigable of input.vacationOptionalNavigable ?? []) {
    if (!recommendationById.has(navigable.summary.habitId)) {
      recommendationById.set(
        navigable.summary.habitId,
        toRecommendationFromNavigable(navigable, { vacationPaused: true })
      )
    } else {
      const existing = recommendationById.get(navigable.summary.habitId)!
      recommendationById.set(navigable.summary.habitId, {
        ...existing,
        recommendation: presentVacationOptionalRecommendation(),
      })
    }
  }

  const completedToday: FocusRecommendation[] = []
  const alreadySatisfied: FocusRecommendation[] = []
  const seen = new Set<string>()

  // Stage 3B: weekly-only (RE not_applicable) + period already met → Optional, not Remaining.
  for (const item of remainingQueue) {
    const summary = item.navigable.summary
    if (hasHabitDayNotTodayAnswer(summary) || hasDashboardLoggedToday(summary, input.referenceDate)) {
      continue
    }
    const evaluation = resolveHabitDayRequirementEvaluation(
      summary,
      input.referenceDate,
      requirementContextFor(item.habitId, summary.habitName)
    )
    if (
      evaluation.aggregateStatus === 'not_applicable' &&
      isAlreadySatisfiedOptionalSignal(summary)
    ) {
      remainingIds.delete(item.habitId)
      seen.add(item.habitId)
      alreadySatisfied.push({
        ...item,
        recommendation: presentAlreadySatisfiedOptionalRecommendation(summary),
      })
    }
  }

  const consider = (habitId: string) => {
    if (seen.has(habitId) || remainingIds.has(habitId) || planningIds.has(habitId)) {
      return
    }
    const recommendation = recommendationById.get(habitId)
    if (!recommendation) {
      return
    }

    const summary = recommendation.navigable.summary
    if (hasHabitDayNotTodayAnswer(summary)) {
      return
    }

    const requirementContext = requirementContextFor(habitId, summary.habitName)

    // Habit Day Requirement Evaluation — Completed Today.
    if (hasHabitDayRequirementsComplete(summary, input.referenceDate, requirementContext)) {
      seen.add(habitId)
      completedToday.push(recommendation)
      return
    }

    // Performed today (AF representative / Focus Completed with activity).
    if (hasDashboardLoggedToday(summary, input.referenceDate)) {
      seen.add(habitId)
      completedToday.push(recommendation)
      return
    }

    // Period / AF / vacation Optional — including Focus AF Completed without activity today.
    if (
      isAlreadySatisfiedOptionalSignal(summary) ||
      vacationOptionalIds.has(habitId) ||
      focusCompletedIds.has(habitId)
    ) {
      seen.add(habitId)
      if (vacationOptionalIds.has(habitId)) {
        alreadySatisfied.push({
          ...recommendation,
          recommendation: presentVacationOptionalRecommendation(),
        })
      } else {
        alreadySatisfied.push({
          ...recommendation,
          recommendation: presentAlreadySatisfiedOptionalRecommendation(summary),
        })
      }
    }
  }

  for (const item of input.presentation.completedToday) {
    consider(item.habitId)
  }

  for (const navigable of input.navigableSummaries) {
    consider(navigable.summary.habitId)
  }

  for (const navigable of input.vacationOptionalNavigable ?? []) {
    consider(navigable.summary.habitId)
  }

  completedToday.sort((left, right) =>
    left.navigable.summary.habitName.localeCompare(right.navigable.summary.habitName)
  )
  alreadySatisfied.sort((left, right) =>
    left.navigable.summary.habitName.localeCompare(right.navigable.summary.habitName)
  )

  return {
    remainingIds,
    completedToday,
    alreadySatisfied,
  }
}
