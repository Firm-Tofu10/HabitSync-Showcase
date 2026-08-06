import { resolveHabitExpectationSatisfiedForMember } from '@/lib/presentation/expectation-satisfaction'

import type { GoalHabitMemberSummary } from './goal-dashboard'
import { resolveDefaultGoalCompletionGroupSeedsForTitle } from './goal-completion-group-defaults'
import type { Goal } from './types'

export const GOAL_COMPLETION_GROUP_RULES = ['complete_any_one'] as const

export type GoalCompletionGroupRule = (typeof GOAL_COMPLETION_GROUP_RULES)[number]

export type GoalCompletionGroupConfig = {
  id: string
  name: string
  rule: GoalCompletionGroupRule
  memberHabitIds: string[]
}

export type GoalConfig = {
  completionGroups?: GoalCompletionGroupConfig[]
}

export type GoalCompletionGroupMemberPresentation = {
  habitId: string
  habitName: string
  completedToday: boolean
}

export type GoalCompletionGroupPresentation = {
  id: string
  name: string
  rule: GoalCompletionGroupRule
  ruleLabel: string
  summaryLabel: string
  members: GoalCompletionGroupMemberPresentation[]
  satisfiedToday: boolean
  satisfiedByHabitId: string | null
  satisfiedByHabitName: string | null
}

export function parseGoalConfig(value: unknown): GoalConfig {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {}
  }

  const record = value as Record<string, unknown>
  const rawGroups = record.completionGroups

  if (!Array.isArray(rawGroups)) {
    return {}
  }

  const completionGroups: GoalCompletionGroupConfig[] = []

  for (const [index, item] of rawGroups.entries()) {
    if (!item || typeof item !== 'object') {
      continue
    }

    const group = item as Record<string, unknown>
    const name = typeof group.name === 'string' ? group.name.trim() : ''
    const rule = group.rule
    const memberHabitIds = Array.isArray(group.memberHabitIds)
      ? group.memberHabitIds.filter((habitId): habitId is string => typeof habitId === 'string')
      : []

    if (!name || rule !== 'complete_any_one' || memberHabitIds.length === 0) {
      continue
    }

    const id =
      typeof group.id === 'string' && group.id.trim()
        ? group.id.trim()
        : slugifyGoalCompletionGroupId(name, index)

    completionGroups.push({
      id,
      name,
      rule,
      memberHabitIds,
    })
  }

  return { completionGroups }
}

export function mergeGoalCompletionGroupsIntoConfig(
  config: GoalConfig | null | undefined,
  completionGroups: GoalCompletionGroupConfig[]
): GoalConfig {
  return {
    ...(config ?? {}),
    completionGroups,
  }
}

export function readGoalCompletionGroupsFromGoal(goal: Goal): GoalCompletionGroupConfig[] {
  const fromConfig = goal.config?.completionGroups ?? []
  if (fromConfig.length > 0) {
    return fromConfig
  }

  const seeds = resolveDefaultGoalCompletionGroupSeedsForTitle(goal.title)
  if (seeds.length === 0) {
    return []
  }

  return seeds.map((seed, index) => ({
    id: slugifyGoalCompletionGroupId(seed.name, index),
    name: seed.name,
    rule: seed.rule,
    memberHabitIds: [],
  }))
}

function slugifyGoalCompletionGroupId(name: string, index: number): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

  return slug || `completion-group-${index}`
}

function presentGoalCompletionGroupRuleLabel(rule: GoalCompletionGroupRule): string {
  switch (rule) {
    case 'complete_any_one':
      return 'Complete ANY ONE'
  }
}

function presentGoalCompletionGroupSummaryLabel(rule: GoalCompletionGroupRule): string {
  switch (rule) {
    case 'complete_any_one':
      return 'Complete one project today.'
  }
}

function resolveGroupMemberConfigs(
  group: GoalCompletionGroupConfig,
  members: readonly GoalHabitMemberSummary[],
  goalTitle: string
): string[] {
  if (group.memberHabitIds.length > 0) {
    return group.memberHabitIds
  }

  const seed = resolveDefaultGoalCompletionGroupSeedsForTitle(goalTitle).find(
    (item) => item.name === group.name
  )
  if (!seed) {
    return []
  }

  const membersByName = new Map(
    members.map((member) => [member.habitName.trim().toLowerCase(), member.habitId])
  )

  return seed.memberHabitNames
    .map((name) => membersByName.get(name.trim().toLowerCase()))
    .filter((habitId): habitId is string => Boolean(habitId))
}

function isMemberExpectationSatisfied(
  member: GoalHabitMemberSummary | undefined,
  referenceDate: string
): boolean {
  if (!member?.isActive) {
    return false
  }

  return resolveHabitExpectationSatisfiedForMember({
    platformSummary: member.platformSummary,
    habitName: member.habitName,
    archetypeConfig: member.archetypeConfig,
    referenceDate,
  })
}

/**
 * Composes goal completion group presentation from existing habit summaries.
 * Group satisfaction uses the same expectation satisfaction model as focus and health badges.
 */
export function composeGoalCompletionGroupsPresentation(input: {
  goal: Goal
  members: readonly GoalHabitMemberSummary[]
  referenceDate: string
}): GoalCompletionGroupPresentation[] {
  const memberById = new Map(input.members.map((member) => [member.habitId, member]))
  const groupConfigs = readGoalCompletionGroupsFromGoal(input.goal)

  return groupConfigs
    .map((group) => {
      const memberHabitIds = resolveGroupMemberConfigs(group, input.members, input.goal.title)
      const groupMembers = memberHabitIds
        .map((habitId) => memberById.get(habitId))
        .filter((member): member is GoalHabitMemberSummary => Boolean(member))
        .map((member) => ({
          habitId: member.habitId,
          habitName: member.habitName,
          completedToday: isMemberExpectationSatisfied(member, input.referenceDate),
        }))

      const satisfiedMember = groupMembers.find((member) => member.completedToday) ?? null
      const satisfiedToday =
        group.rule === 'complete_any_one' ? satisfiedMember !== null : false

      return {
        id: group.id,
        name: group.name,
        rule: group.rule,
        ruleLabel: presentGoalCompletionGroupRuleLabel(group.rule),
        summaryLabel: presentGoalCompletionGroupSummaryLabel(group.rule),
        members: groupMembers,
        satisfiedToday,
        satisfiedByHabitId: satisfiedMember?.habitId ?? null,
        satisfiedByHabitName: satisfiedMember?.habitName ?? null,
      }
    })
    .filter((group) => group.members.length > 0)
}
