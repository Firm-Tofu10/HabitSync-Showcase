import type { GoalPortfolioSummary } from '@/lib/goals/goal-dashboard'
import type { GoalHealthSummary } from '@/lib/goals/goal-health'
import { presentGoalHealthStatusLabel } from '@/lib/goals/goal-health'
import type { Goal } from '@/lib/goals/types'
import type {
  GoalReviewAchievement,
  GoalReviewConcern,
  GoalReviewEvidence,
  SaveGoalReviewInput,
} from '@/lib/product-memory/types'
import {
  deriveReviewPeriod,
  presentReviewHorizonLabel,
  type ReviewHorizon,
} from '@/lib/time/review-period'

export type GenerateGoalReviewInput = {
  userId: string
  goal: Goal
  portfolio: GoalPortfolioSummary
  horizon: ReviewHorizon
  referenceDate: string
  timezone?: string
  generatedAt?: string
}

function buildAchievements(portfolio: GoalPortfolioSummary): GoalReviewAchievement[] {
  const achievements: GoalReviewAchievement[] = []

  for (const contributor of portfolio.goalHealth.strongestHabits) {
    if (contributor.habitHealth.healthState === 'THRIVING') {
      achievements.push({
        habitId: contributor.habitId,
        habitName: contributor.habitName,
        summary: `${contributor.habitName} is thriving this period.`,
        source: 'HabitHealthResult.healthState',
      })
    }
  }

  for (const member of portfolio.members) {
    const summary = member.platformSummary
    if (!summary) {
      continue
    }

    const streak = summary.activitySummary.currentStreak
    if (streak !== null && streak >= 7) {
      achievements.push({
        habitId: member.habitId,
        habitName: member.habitName,
        summary: `${member.habitName} maintained a ${streak}-day streak.`,
        source: 'HabitActivitySummary.currentStreak',
      })
    }

    const win = summary.coaching.win?.trim()
    if (win) {
      achievements.push({
        habitId: member.habitId,
        habitName: member.habitName,
        summary: win,
        source: 'SharedCoachingSummary.win',
      })
    }
  }

  const seen = new Set<string>()
  return achievements
    .filter((item) => {
      const key = `${item.habitId}:${item.summary}`
      if (seen.has(key)) {
        return false
      }
      seen.add(key)
      return true
    })
    .slice(0, 6)
}

function buildConcerns(portfolio: GoalPortfolioSummary): GoalReviewConcern[] {
  const concerns: GoalReviewConcern[] = []

  for (const contributor of portfolio.goalHealth.weakestHabits) {
    const state = contributor.habitHealth.healthState
    if (state === 'AT_RISK' || state === 'DECLINING' || state === 'CRITICAL') {
      concerns.push({
        habitId: contributor.habitId,
        habitName: contributor.habitName,
        summary: `${contributor.habitName} health is ${state.toLowerCase().replace('_', ' ')}.`,
        source: 'HabitHealthResult.healthState',
      })
    }

    for (const indicator of contributor.habitHealth.riskIndicators) {
      if (indicator.severity === 'warning' || indicator.severity === 'critical') {
        concerns.push({
          habitId: contributor.habitId,
          habitName: contributor.habitName,
          summary: `${contributor.habitName} flagged ${indicator.severity} risk (${indicator.messageKey}).`,
          source: 'HabitHealthResult.riskIndicators',
        })
      }
    }
  }

  for (const member of portfolio.members) {
    if (!member.isActive) {
      concerns.push({
        habitId: member.habitId,
        habitName: member.habitName,
        summary: `${member.habitName} is inactive for this goal portfolio.`,
        source: 'habits.is_active',
      })
    }

    const concern = member.platformSummary?.coaching.concern?.trim()
    if (concern) {
      concerns.push({
        habitId: member.habitId,
        habitName: member.habitName,
        summary: concern,
        source: 'SharedCoachingSummary.concern',
      })
    }
  }

  const seen = new Set<string>()
  return concerns
    .filter((item) => {
      const key = `${item.habitId}:${item.summary}`
      if (seen.has(key)) {
        return false
      }
      seen.add(key)
      return true
    })
    .slice(0, 6)
}

function buildReviewEvidence(
  reviewPeriod: SaveGoalReviewInput['reviewPeriod'],
  goalHealth: GoalHealthSummary
): GoalReviewEvidence[] {
  return [
    {
      label: 'Review horizon',
      value: reviewPeriod.horizon,
      source: 'ReviewPeriod.horizon',
    },
    {
      label: 'Period start',
      value: reviewPeriod.periodStartDateKey,
      source: 'ReviewPeriod.periodStartDateKey',
    },
    {
      label: 'Period end',
      value: reviewPeriod.periodEndDateKey,
      source: 'ReviewPeriod.periodEndDateKey',
    },
    ...goalHealth.evidence,
  ]
}

function buildGeneratedSummary(
  goal: Goal,
  horizon: ReviewHorizon,
  reviewPeriod: SaveGoalReviewInput['reviewPeriod'],
  goalHealth: GoalHealthSummary,
  achievements: GoalReviewAchievement[],
  concerns: GoalReviewConcern[]
): string {
  const horizonLabel = presentReviewHorizonLabel(horizon)
  const statusLabel = presentGoalHealthStatusLabel(goalHealth.overallStatus)
  const strongest = goalHealth.strongestHabits[0]?.habitName
  const focus = goalHealth.weakestHabits[0]?.habitName

  const lines = [
    `${horizonLabel} Goal Review for ${goal.title} (${reviewPeriod.periodStartDateKey} to ${reviewPeriod.periodEndDateKey}).`,
    `Goal Health is ${statusLabel} with ${goalHealth.healthyCount} healthy, ${goalHealth.attentionCount} needing attention, and ${goalHealth.dormantCount} dormant habits.`,
  ]

  if (strongest) {
    lines.push(`Strongest contributor: ${strongest}.`)
  }

  if (focus && goalHealth.attentionCount > 0) {
    lines.push(`Habit needing attention: ${focus}.`)
  }

  if (achievements.length > 0) {
    lines.push(`Achievements: ${achievements.map((item) => item.summary).join(' ')}`)
  }

  if (concerns.length > 0) {
    lines.push(`Concerns: ${concerns.map((item) => item.summary).join(' ')}`)
  }

  return lines.join(' ')
}

/**
 * Deterministic Goal Review generator — composes existing Goal Health and habit summaries.
 * Does not evaluate raw logs or call engine functions.
 */
export function generateGoalReview(input: GenerateGoalReviewInput): SaveGoalReviewInput {
  const timezone = input.timezone ?? 'UTC'
  const reviewPeriod = deriveReviewPeriod(input.horizon, input.referenceDate, timezone)
  const goalHealth = input.portfolio.goalHealth
  const achievements = buildAchievements(input.portfolio)
  const concerns = buildConcerns(input.portfolio)
  const generatedAt = input.generatedAt ?? `${input.referenceDate}T12:00:00.000Z`

  return {
    userId: input.userId,
    goalId: input.goal.id,
    reviewPeriod,
    startDate: reviewPeriod.periodStartDateKey,
    endDate: reviewPeriod.periodEndDateKey,
    generatedAt,
    goalHealth,
    strongestHabits: goalHealth.strongestHabits,
    weakestHabits: goalHealth.weakestHabits,
    achievements,
    concerns,
    evidence: buildReviewEvidence(reviewPeriod, goalHealth),
    generatedSummary: buildGeneratedSummary(
      input.goal,
      input.horizon,
      reviewPeriod,
      goalHealth,
      achievements,
      concerns
    ),
  }
}
