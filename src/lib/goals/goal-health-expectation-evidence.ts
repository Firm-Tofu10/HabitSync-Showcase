import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import { getCalendarWeekRange } from '@/lib/consistency/calendar-week'
import { resolveHabitExpectation } from '@/lib/habits/habit-expectation-defaults'
import {
  computeExpectationProgressPresentation,
  isExpectationWindowSatisfied,
  isWeeklyMinuteExpectation,
  resolveHabitWeeklyStudyGoalMinutes,
} from '@/lib/habits/habit-expectation-progress'
import type { HabitExpectation } from '@/lib/habits/habit-expectation'
import type { CapacityContext } from '@/lib/capacity'
import {
  presentHabitCapacityDetailLine,
  resolveHabitCapacityState,
} from '@/lib/capacity/resolve-capacity-context'
import { hasDashboardLoggedToday } from '@/lib/presentation/dashboard-portfolio-groups'
import {
  isHabitExpectationSatisfied,
  resolveHabitExpectationSatisfiedForMember,
} from '@/lib/presentation/expectation-satisfaction'

import type { GoalCompletionGroupPresentation } from './goal-completion-groups'
import type { GoalHabitMemberSummary } from './goal-dashboard'

export type GoalMemberEvidenceCategory =
  | 'healthy'
  | 'needs_attention'
  | 'building_history'
  | 'retired'
  | 'dormant'
  | 'recently_active'
  | 'not_due_yet'
  | 'neutral'
  | 'capacity_paused'

export type GoalHealthEvidenceContext = {
  referenceDate?: string
  completionGroups?: readonly GoalCompletionGroupPresentation[]
  capacity?: CapacityContext
}

export type GoalMemberEvidenceResolution = {
  category: GoalMemberEvidenceCategory
  detailLine: string
  suppressLegacyAttention: boolean
}

function readReferenceDate(
  member: GoalHabitMemberSummary,
  context: GoalHealthEvidenceContext
): string | null {
  return (
    context.referenceDate ??
    member.platformSummary?.habitHealth.referenceDate ??
    null
  )
}

function computeDaysIntoCalendarWeek(referenceDate: string): number {
  const { weekStart } = getCalendarWeekRange(referenceDate)
  const start = new Date(`${weekStart}T12:00:00Z`)
  const ref = new Date(`${referenceDate}T12:00:00Z`)
  return Math.floor((ref.getTime() - start.getTime()) / 86_400_000) + 1
}

function readWeeklyStudyMinutesFromSummary(summary: HabitPlatformSummary): number | null {
  const goalProgress = summary.activitySummary.metrics.find((metric) => metric.label === 'Goal progress')
  if (!goalProgress?.sublabel) {
    return null
  }

  const match = /^(\d+)\s*\/\s*\d+\s*min/.exec(goalProgress.sublabel)
  return match ? Number(match[1]) : null
}

function readWeeklyProgressCount(
  member: GoalHabitMemberSummary,
  expectation: HabitExpectation
): number {
  const summary = member.platformSummary
  if (!summary) {
    return 0
  }

  if (isWeeklyMinuteExpectation(expectation, summary.archetypeId)) {
    return readWeeklyStudyMinutesFromSummary(summary) ?? 0
  }

  if (summary.archetypeId === 'learning') {
    return summary.habitConsistency.activeDaysThisWeek ?? 0
  }

  return summary.activitySummary.weekCount ?? 0
}

function isWeeklyExpectationNotDueYet(
  expectation: HabitExpectation,
  progressCount: number,
  referenceDate: string
): boolean {
  if (
    expectation.frequency !== 'weekly' ||
    isExpectationWindowSatisfied(progressCount, expectation.targetCount)
  ) {
    return false
  }

  if (progressCount > 0) {
    return false
  }

  const daysIntoWeek = computeDaysIntoCalendarWeek(referenceDate)
  return daysIntoWeek <= 2
}

function resolveCompletionGroupEvidence(
  member: GoalHabitMemberSummary,
  groups: readonly GoalCompletionGroupPresentation[]
): GoalMemberEvidenceResolution | null {
  for (const group of groups) {
    const groupMember = group.members.find((item) => item.habitId === member.habitId)
    if (!groupMember || !group.satisfiedToday) {
      continue
    }

    if (groupMember.completedToday) {
      return {
        category: 'healthy',
        detailLine: `Met the ${group.name} expectation.`,
        suppressLegacyAttention: true,
      }
    }

    if (group.satisfiedByHabitName) {
      return {
        category: 'neutral',
        detailLine: `${group.name} expectation satisfied through ${group.satisfiedByHabitName}.`,
        suppressLegacyAttention: true,
      }
    }
  }

  return null
}

function resolveExpectationProgressEvidence(
  member: GoalHabitMemberSummary,
  referenceDate: string
): GoalMemberEvidenceResolution | null {
  const summary = member.platformSummary
  if (!summary) {
    return null
  }

  const expectation = resolveHabitExpectation(member.archetypeConfig, member.habitName)

  if (
    resolveHabitExpectationSatisfiedForMember({
      platformSummary: summary,
      habitName: member.habitName,
      archetypeConfig: member.archetypeConfig,
      referenceDate,
    })
  ) {
    if (isWeeklyMinuteExpectation(expectation, summary.archetypeId)) {
      const weeklyTargetMinutes = resolveHabitWeeklyStudyGoalMinutes({
        habitName: member.habitName,
        archetypeConfig: member.archetypeConfig,
      })
      const actualMinutes =
        readWeeklyStudyMinutesFromSummary(summary) ??
        readWeeklyProgressCount(member, expectation)
      const progress = computeExpectationProgressPresentation({
        actualMinutes,
        weeklyTargetMinutes,
      })

      return {
        category: 'healthy',
        detailLine:
          progress.percent > 100
            ? 'Consistently exceeded its weekly expectation.'
            : 'Met its weekly expectation.',
        suppressLegacyAttention: true,
      }
    }

    if (expectation.frequency === 'weekly' || expectation.frequency === 'workdays') {
      return {
        category: 'healthy',
        detailLine:
          expectation.frequency === 'workdays'
            ? 'Met its workweek expectation.'
            : "Met this week's expectation.",
        suppressLegacyAttention: true,
      }
    }

    return {
      category: 'healthy',
      detailLine: 'Consistently met its daily expectation.',
      suppressLegacyAttention: true,
    }
  }

  if (isWeeklyMinuteExpectation(expectation, summary.archetypeId)) {
    const weeklyTargetMinutes = resolveHabitWeeklyStudyGoalMinutes({
      habitName: member.habitName,
      archetypeConfig: member.archetypeConfig,
    })
    const actualMinutes =
      readWeeklyStudyMinutesFromSummary(summary) ??
      readWeeklyProgressCount(member, expectation)
    const progress = computeExpectationProgressPresentation({
      actualMinutes,
      weeklyTargetMinutes: weeklyTargetMinutes,
    })

    if (isExpectationWindowSatisfied(actualMinutes, weeklyTargetMinutes)) {
      return {
        category: 'healthy',
        detailLine:
          progress.percent > 100
            ? 'Consistently exceeded its weekly expectation.'
            : 'Met its weekly expectation.',
        suppressLegacyAttention: true,
      }
    }

    if (isWeeklyExpectationNotDueYet(expectation, actualMinutes, referenceDate)) {
      return {
        category: 'not_due_yet',
        detailLine: `Weekly target (${weeklyTargetMinutes} min) has not started yet this week.`,
        suppressLegacyAttention: true,
      }
    }

    if (actualMinutes > 0) {
      return {
        category: 'healthy',
        detailLine: `${progress.ratioLabel} toward this week's study expectation.`,
        suppressLegacyAttention: true,
      }
    }
  }

  if (expectation.frequency === 'weekly') {
    const progressCount = readWeeklyProgressCount(member, expectation)

    if (isExpectationWindowSatisfied(progressCount, expectation.targetCount)) {
      return {
        category: 'healthy',
        detailLine: "Met this week's expectation.",
        suppressLegacyAttention: true,
      }
    }

    if (isWeeklyExpectationNotDueYet(expectation, progressCount, referenceDate)) {
      return {
        category: 'not_due_yet',
        detailLine: `Weekly target (${progressCount} / ${expectation.targetCount}) is not due yet.`,
        suppressLegacyAttention: true,
      }
    }

    if (progressCount > 0) {
      return {
        category: 'healthy',
        detailLine: `Completed ${progressCount} of ${expectation.targetCount} planned weekly sessions.`,
        suppressLegacyAttention: true,
      }
    }

    return {
      category: 'needs_attention',
      detailLine: 'Weekly target has not been completed yet.',
      suppressLegacyAttention: true,
    }
  }

  if (expectation.frequency === 'daily') {
    const completionRate7d = summary.habitHealth.evidence.inputsSummary.completionRate7d
    const rate = typeof completionRate7d === 'number' ? completionRate7d : null
    const activeDays = summary.habitConsistency.activeDaysThisWeek ?? 0

    if (
      (rate !== null && rate >= 0.5) ||
      isExpectationWindowSatisfied(activeDays, expectation.targetCount)
    ) {
      return {
        category: 'healthy',
        detailLine: 'Consistently met its daily expectation.',
        suppressLegacyAttention: true,
      }
    }
  }

  if (expectation.frequency === 'workdays') {
    const activeDays = summary.habitConsistency.activeDaysThisWeek ?? 0
    if (isExpectationWindowSatisfied(activeDays, expectation.targetCount)) {
      return {
        category: 'healthy',
        detailLine: 'Met its workweek expectation.',
        suppressLegacyAttention: true,
      }
    }
  }

  return null
}

function resolveTodayCompletionEvidence(
  member: GoalHabitMemberSummary,
  referenceDate: string
): GoalMemberEvidenceResolution | null {
  const summary = member.platformSummary
  if (
    !summary ||
    !isHabitExpectationSatisfied(summary, referenceDate, {
      expectation: resolveHabitExpectation(member.archetypeConfig, member.habitName),
    })
  ) {
    return null
  }

  if (!hasDashboardLoggedToday(summary, referenceDate)) {
    return null
  }

  return {
    category: 'healthy',
    detailLine: `${member.habitName} was active today.`,
    suppressLegacyAttention: true,
  }
}

function readDaysSinceLastPerformed(summary: HabitPlatformSummary): number | null {
  const value = summary.habitHealth.evidence.inputsSummary.daysSinceLastPerformed
  return typeof value === 'number' ? value : null
}

function readRecoveryPhase(summary: HabitPlatformSummary): string | null {
  const value = summary.habitHealth.evidence.inputsSummary.recoveryPhase
  return typeof value === 'string' ? value : null
}

function hasAttentionRisk(summary: HabitPlatformSummary): boolean {
  return summary.habitHealth.riskIndicators.some(
    (indicator) => indicator.severity === 'warning' || indicator.severity === 'critical'
  )
}

function resolveLegacyAttentionEvidence(
  member: GoalHabitMemberSummary
): GoalMemberEvidenceResolution | null {
  const summary = member.platformSummary
  if (!summary || !member.isActive) {
    return null
  }

  const daysSince = readDaysSinceLastPerformed(summary)
  const prolongedInactivity = daysSince !== null && daysSince > 14

  if (prolongedInactivity) {
    return {
      category: 'needs_attention',
      detailLine: `${member.habitName} has not been active in ${daysSince} days.`,
      suppressLegacyAttention: false,
    }
  }

  if (summary.habitHealth.healthState === 'CRITICAL') {
    return {
      category: 'needs_attention',
      detailLine: `${member.habitName} is in a critical health state.`,
      suppressLegacyAttention: false,
    }
  }

  if (hasAttentionRisk(summary) && daysSince !== null && daysSince > 7) {
    return {
      category: 'needs_attention',
      detailLine: `${member.habitName} has warning indicators in recent health evidence.`,
      suppressLegacyAttention: false,
    }
  }

  return null
}

function resolveCapacityPauseEvidence(
  member: GoalHabitMemberSummary,
  context: GoalHealthEvidenceContext
): GoalMemberEvidenceResolution | null {
  if (!context.capacity) {
    return null
  }

  const capacityState = resolveHabitCapacityState(member.habitId, context.capacity)
  if (!capacityState.isPaused || !capacityState.event) {
    return null
  }

  const detailLine =
    presentHabitCapacityDetailLine(capacityState) ??
    `${member.habitName} expectations are paused during ${capacityState.event.title}.`

  return {
    category: 'capacity_paused',
    detailLine,
    suppressLegacyAttention: true,
  }
}

/**
 * Canonical Goal Member Classification.
 *
 * Single authority for Goal Health presentation (summary counts + member rows).
 * Priority: Inactive (retired) → Recovery dormant → Capacity pause → Completion Group →
 * Expectation Progress → Today's completion → Legacy health → Building history / healthy /
 * recently_active.
 */
export function resolveGoalMemberEvidence(
  member: GoalHabitMemberSummary,
  context: GoalHealthEvidenceContext = {}
): GoalMemberEvidenceResolution {
  if (!member.isActive) {
    return {
      category: 'retired',
      detailLine: `${member.habitName} is retired from the active portfolio.`,
      suppressLegacyAttention: true,
    }
  }

  const summary = member.platformSummary
  if (!summary) {
    return {
      category: 'building_history',
      detailLine: `${member.habitName} does not have enough platform data yet.`,
      suppressLegacyAttention: true,
    }
  }

  if (readRecoveryPhase(summary) === 'dormant') {
    return {
      category: 'dormant',
      detailLine: `${member.habitName} is dormant — no recent recovery activity.`,
      suppressLegacyAttention: true,
    }
  }

  const referenceDate = readReferenceDate(member, context)

  const capacityEvidence = resolveCapacityPauseEvidence(member, context)
  if (capacityEvidence) {
    return capacityEvidence
  }

  const completionGroupEvidence = resolveCompletionGroupEvidence(
    member,
    context.completionGroups ?? []
  )
  if (completionGroupEvidence) {
    return completionGroupEvidence
  }

  if (referenceDate) {
    const expectationEvidence = resolveExpectationProgressEvidence(member, referenceDate)
    if (expectationEvidence) {
      return expectationEvidence
    }

    const todayEvidence = resolveTodayCompletionEvidence(member, referenceDate)
    if (todayEvidence) {
      return todayEvidence
    }
  }

  const legacyAttention = resolveLegacyAttentionEvidence(member)
  if (legacyAttention) {
    return legacyAttention
  }

  if (summary.habitHealth.healthState === 'THRIVING' || summary.habitHealth.healthState === 'STABLE') {
    return {
      category: 'healthy',
      detailLine: `${member.habitName} has remained active this week.`,
      suppressLegacyAttention: true,
    }
  }

  return {
    category: 'recently_active',
    detailLine: `${member.habitName} is ${summary.currentFormLabel.toLowerCase()} with recent activity.`,
    suppressLegacyAttention: true,
  }
}

/** Portfolio Dormant count — recovery dormant + inactive (retired). */
export function isGoalMemberDormantCategory(category: GoalMemberEvidenceCategory): boolean {
  return category === 'dormant' || category === 'retired'
}

export function isGoalMemberAttentionCategory(category: GoalMemberEvidenceCategory): boolean {
  return category === 'needs_attention'
}

export function isGoalMemberHealthyCategory(category: GoalMemberEvidenceCategory): boolean {
  return (
    category === 'healthy' ||
    category === 'recently_active' ||
    category === 'neutral' ||
    category === 'capacity_paused'
  )
}
