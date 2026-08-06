import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import type { CapacityContext } from '@/lib/capacity'
import { isHabitExpectationPausedByCapacity } from '@/lib/capacity'
import { resolveHabitExpectation } from '@/lib/habits/habit-expectation-defaults'
import { resolveHabitArchetypeId } from '@/lib/navigation/archetype-route-policy'
import {
  DASHBOARD_LEVEL_THREE_ACTIONS,
  getDashboardLogActionLabel,
  resolveDashboardInteractionLevel,
} from '@/lib/navigation/dashboard-interaction-policy'

import type { DashboardNavigableSummary } from './dashboard-portfolio-groups'
import { hasDashboardLoggedToday } from './dashboard-portfolio-groups'
import { hasHabitDayRequirementsComplete } from './habit-day-requirement-presentation'
import { PRESENTATION_TERMINOLOGY } from './terminology'

export type DashboardTodayCompletionPresentation = {
  completedToday: boolean
  completionBadgeLabel: string | null
  primaryActionLabel: string
  primaryActionDisabled: boolean
  secondaryActionLabel: string | null
}

/**
 * Habit Day completion for Dashboard card / badge presentation (C7 Stage 3A).
 * Consumes Habit Day Requirement Evaluation — not legacy period heuristics.
 */
export function hasDashboardCompletedToday(
  summary: HabitPlatformSummary,
  referenceDate: string
): boolean {
  const expectation = resolveHabitExpectation(undefined, summary.habitName)
  return hasHabitDayRequirementsComplete(summary, referenceDate, { expectation })
}

/**
 * Badge label when Habit Day RE reports complete.
 * Labels are presentation-only; the gate is Requirement Evaluation.
 */
export function resolveDashboardTodayCompletionBadge(
  summary: HabitPlatformSummary,
  referenceDate: string
): string | null {
  const expectation = resolveHabitExpectation(undefined, summary.habitName)
  if (!hasHabitDayRequirementsComplete(summary, referenceDate, { expectation })) {
    return null
  }

  if (hasDashboardLoggedToday(summary, referenceDate)) {
    if (summary.archetypeId === 'custom') {
      return PRESENTATION_TERMINOLOGY.outcomeYes
    }
    return PRESENTATION_TERMINOLOGY.loggedToday
  }

  if (summary.archetypeId === 'custom') {
    return PRESENTATION_TERMINOLOGY.outcomeYes
  }

  return PRESENTATION_TERMINOLOGY.loggedToday
}

export function resolveDashboardTodayCompletionPresentation(
  summary: HabitPlatformSummary,
  referenceDate: string
): DashboardTodayCompletionPresentation {
  const completedToday = hasDashboardCompletedToday(summary, referenceDate)
  const interactionLevel = resolveDashboardInteractionLevel(summary.archetypeId)
  const archetypeId = resolveHabitArchetypeId(summary.archetypeId)
  const completionBadgeLabel = resolveDashboardTodayCompletionBadge(summary, referenceDate)

  // Outcome Logging No — third state: answered without Habit Day success.
  // RE marks the requirement impossible / incomplete; presentation owns the label.
  if (summary.checkoffDayOutcome === 'no' && !completedToday) {
    return {
      completedToday: false,
      completionBadgeLabel: PRESENTATION_TERMINOLOGY.notToday,
      primaryActionLabel: PRESENTATION_TERMINOLOGY.notToday,
      primaryActionDisabled: true,
      secondaryActionLabel: null,
    }
  }

  if (interactionLevel === 3) {
    return {
      completedToday,
      completionBadgeLabel,
      primaryActionLabel: completedToday
        ? 'Import Another Session'
        : DASHBOARD_LEVEL_THREE_ACTIONS.importSession,
      primaryActionDisabled: false,
      secondaryActionLabel: completedToday
        ? DASHBOARD_LEVEL_THREE_ACTIONS.manualSession
        : DASHBOARD_LEVEL_THREE_ACTIONS.manualSession,
    }
  }

  if (archetypeId === 'custom') {
    return {
      completedToday,
      completionBadgeLabel: completedToday
        ? PRESENTATION_TERMINOLOGY.outcomeYes
        : completionBadgeLabel,
      primaryActionLabel: completedToday
        ? PRESENTATION_TERMINOLOGY.outcomeYes
        : getDashboardLogActionLabel(1, archetypeId),
      primaryActionDisabled: completedToday,
      secondaryActionLabel: null,
    }
  }

  if (archetypeId === 'learning') {
    return {
      completedToday,
      completionBadgeLabel,
      primaryActionLabel: completedToday ? 'Log Another Session' : getDashboardLogActionLabel(2, archetypeId),
      primaryActionDisabled: false,
      secondaryActionLabel: null,
    }
  }

  if (archetypeId === 'water_intake') {
    return {
      completedToday,
      completionBadgeLabel,
      primaryActionLabel: completedToday ? 'Log More' : getDashboardLogActionLabel(1, archetypeId),
      primaryActionDisabled: false,
      secondaryActionLabel: null,
    }
  }

  if (archetypeId === 'sleep') {
    return {
      completedToday,
      completionBadgeLabel,
      primaryActionLabel: completedToday ? 'Log Again' : getDashboardLogActionLabel(1, archetypeId),
      primaryActionDisabled: false,
      secondaryActionLabel: null,
    }
  }

  return {
    completedToday,
    completionBadgeLabel,
    primaryActionLabel: getDashboardLogActionLabel(interactionLevel, summary.archetypeId),
    primaryActionDisabled: false,
    secondaryActionLabel: null,
  }
}

export type TodaysFocusProgressSummary = {
  completed: number
  total: number
  percent: number
}

/**
 * Focus Progress counter — Habit Day Requirement Evaluation (C7 Stage 3B).
 */
export function summarizeTodaysFocusProgress(
  items: readonly DashboardNavigableSummary[],
  referenceDate: string,
  capacity?: CapacityContext
): TodaysFocusProgressSummary {
  const eligibleItems = capacity
    ? items.filter(
        ({ summary }) => !isHabitExpectationPausedByCapacity(summary.habitId, capacity)
      )
    : items

  const total = eligibleItems.length
  const completed = eligibleItems.filter(({ summary }) =>
    hasDashboardCompletedToday(summary, referenceDate)
  ).length

  return {
    completed,
    total,
    percent: total === 0 ? 0 : Math.round((completed / total) * 100),
  }
}
