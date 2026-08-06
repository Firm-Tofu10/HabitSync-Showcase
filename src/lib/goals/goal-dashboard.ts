import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import type { CapacityContext } from '@/lib/capacity'
import type { Database } from '@/lib/database.types'
import { habitOverviewPath } from '@/lib/navigation/habit-routes'

import {
  composeGoalCompletionGroupsPresentation,
  type GoalCompletionGroupPresentation,
} from './goal-completion-groups'
import { presentHabitHealthLabel } from './habit-health-presentation'
import { composeGoalHealthSummary, type GoalHealthSummary } from './goal-health'
import type { Goal } from './types'

type HabitRow = Database['public']['Tables']['habits']['Row']

export type GoalHabitMemberSummary = {
  habitId: string
  habitName: string
  isActive: boolean
  archetypeConfig: unknown
  platformSummary: HabitPlatformSummary | null
  healthLabel: string | null
  overviewHref: string | null
  latestActivityLabel: string | null
}

export type GoalPortfolioCounts = {
  totalHabits: number
  activeHabits: number
  completedHabits: number
  retiredHabits: number
}

export type GoalPortfolioSummary = {
  goal: Goal
  members: GoalHabitMemberSummary[]
  counts: GoalPortfolioCounts
  latestActivityLabel: string | null
  previewHabitNames: string[]
  goalHealth: GoalHealthSummary
  completionGroups: GoalCompletionGroupPresentation[]
}

export type GoalDashboardIndex = {
  summaries: GoalPortfolioSummary[]
  unassignedMembers: GoalHabitMemberSummary[]
}

function isHabitActive(row: HabitRow): boolean {
  return row.is_active !== false
}

function readDaysSinceLastPerformed(summary: HabitPlatformSummary): number | null {
  const value = summary.habitHealth.evidence.inputsSummary.daysSinceLastPerformed
  return typeof value === 'number' ? value : null
}

function readRecoveryPhase(summary: HabitPlatformSummary): string | null {
  const value = summary.habitHealth.evidence.inputsSummary.recoveryPhase
  return typeof value === 'string' ? value : null
}

/**
 * Presentation-only activity recency from an existing platform summary.
 */
export function presentLatestActivityLabel(summary: HabitPlatformSummary): string | null {
  const daysSince = readDaysSinceLastPerformed(summary)
  if (daysSince === null) {
    const metric = summary.activitySummary.metrics.find((item) =>
      /last/i.test(item.label)
    )
    return metric?.value ?? null
  }

  if (daysSince === 0) {
    return 'Today'
  }
  if (daysSince === 1) {
    return 'Yesterday'
  }
  return `${daysSince} days ago`
}

function pickLatestActivityLabel(members: GoalHabitMemberSummary[]): string | null {
  const labels = members
    .map((member) => member.latestActivityLabel)
    .filter((label): label is string => Boolean(label))

  if (labels.includes('Today')) {
    return 'Today'
  }
  if (labels.includes('Yesterday')) {
    return 'Yesterday'
  }

  const dayCounts = labels
    .map((label) => {
      const match = /^(\d+) days ago$/.exec(label)
      return match ? Number(match[1]) : null
    })
    .filter((value): value is number => value !== null)

  if (dayCounts.length === 0) {
    return labels[0] ?? null
  }

  const minDays = Math.min(...dayCounts)
  if (minDays === 0) {
    return 'Today'
  }
  if (minDays === 1) {
    return 'Yesterday'
  }
  return `${minDays} days ago`
}

function derivePortfolioCounts(
  members: GoalHabitMemberSummary[],
  summariesByHabitId: Map<string, HabitPlatformSummary>
): GoalPortfolioCounts {
  let activeHabits = 0
  let completedHabits = 0
  let retiredHabits = 0

  for (const member of members) {
    if (!member.isActive) {
      retiredHabits += 1
      continue
    }

    activeHabits += 1
    const summary = summariesByHabitId.get(member.habitId)
    if (!summary) {
      continue
    }

    if (summary.habitHealth.healthState === 'THRIVING') {
      completedHabits += 1
      continue
    }

    const recoveryPhase = readRecoveryPhase(summary)
    if (recoveryPhase === 'dormant') {
      retiredHabits += 1
      activeHabits -= 1
    }
  }

  return {
    totalHabits: members.length,
    activeHabits,
    completedHabits,
    retiredHabits,
  }
}

function buildMemberSummary(
  habit: HabitRow,
  platformSummary: HabitPlatformSummary | null,
  knownHabitIds: ReadonlySet<string>
): GoalHabitMemberSummary {
  return {
    habitId: habit.id,
    habitName: habit.name,
    isActive: isHabitActive(habit),
    archetypeConfig: habit.archetype_config,
    platformSummary,
    healthLabel: platformSummary ? presentHabitHealthLabel(platformSummary) : null,
    overviewHref: habitOverviewPath(habit.id, knownHabitIds),
    latestActivityLabel: platformSummary ? presentLatestActivityLabel(platformSummary) : null,
  }
}

export function composeGoalPortfolioSummary(
  goal: Goal,
  habitRows: HabitRow[],
  habitIds: string[],
  platformSummaries: HabitPlatformSummary[],
  knownHabitIds: ReadonlySet<string>,
  referenceDate?: string,
  capacity?: CapacityContext
): GoalPortfolioSummary {
  const summariesByHabitId = new Map(platformSummaries.map((summary) => [summary.habitId, summary]))
  const habitsById = new Map(habitRows.map((habit) => [habit.id, habit]))

  const members = habitIds
    .map((habitId) => {
      const habit = habitsById.get(habitId)
      if (!habit) {
        return null
      }
      return buildMemberSummary(habit, summariesByHabitId.get(habitId) ?? null, knownHabitIds)
    })
    .filter((member): member is GoalHabitMemberSummary => member !== null)
    .sort((left, right) => left.habitName.localeCompare(right.habitName))

  const resolvedReferenceDate =
    referenceDate ??
    members.find((member) => member.platformSummary)?.platformSummary?.habitHealth.referenceDate

  if (!resolvedReferenceDate) {
    throw new Error(
      'composeGoalPortfolioSummary requires referenceDate from Canonical Temporal Context'
    )
  }

  const completionGroups = composeGoalCompletionGroupsPresentation({
    goal,
    members,
    referenceDate: resolvedReferenceDate,
  })

  return {
    goal,
    members,
    counts: derivePortfolioCounts(members, summariesByHabitId),
    latestActivityLabel: pickLatestActivityLabel(members),
    previewHabitNames: members.slice(0, 4).map((member) => member.habitName),
    goalHealth: composeGoalHealthSummary(
      goal.id,
      members,
      `${resolvedReferenceDate}T00:00:00.000Z`,
      {
        referenceDate: resolvedReferenceDate,
        completionGroups,
        capacity,
      }
    ),
    completionGroups,
  }
}

export function composeGoalDashboardIndex(input: {
  goals: Goal[]
  habitRows: HabitRow[]
  habitGoalMap: Record<string, string>
  platformSummaries: HabitPlatformSummary[]
  /**
   * Canonical evaluation / presentation Habit Day from CTC.
   * Required so empty-summary trees never invent a UTC calendar day.
   */
  referenceDate: string
  capacity?: CapacityContext
}): GoalDashboardIndex {
  const knownHabitIds = new Set(input.habitRows.map((habit) => habit.id))
  const summariesByGoalId = new Map<string, string[]>()

  for (const [habitId, goalId] of Object.entries(input.habitGoalMap)) {
    const existing = summariesByGoalId.get(goalId) ?? []
    existing.push(habitId)
    summariesByGoalId.set(goalId, existing)
  }

  const referenceDate = input.referenceDate

  const capacity =
    input.capacity ??
    ({
      referenceDate,
      events: [],
      habitGoalMap: input.habitGoalMap,
    } satisfies CapacityContext)

  const summaries = input.goals.map((goal) =>
    composeGoalPortfolioSummary(
      goal,
      input.habitRows,
      summariesByGoalId.get(goal.id) ?? [],
      input.platformSummaries,
      knownHabitIds,
      referenceDate,
      capacity
    )
  )

  const assignedHabitIds = new Set(Object.keys(input.habitGoalMap))
  const unassignedMembers = input.habitRows
    .filter((habit) => !assignedHabitIds.has(habit.id))
    .map((habit) => {
      const summary =
        input.platformSummaries.find((item) => item.habitId === habit.id) ?? null
      return buildMemberSummary(habit, summary, knownHabitIds)
    })
    .sort((left, right) => left.habitName.localeCompare(right.habitName))

  return {
    summaries,
    unassignedMembers,
  }
}
