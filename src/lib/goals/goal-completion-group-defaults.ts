import { normalizeAlphaPortfolioName } from '@/lib/alpha/alpha-portfolio-config'

import type { GoalCompletionGroupRule } from './goal-completion-groups'

export type GoalCompletionGroupSeed = {
  name: string
  rule: GoalCompletionGroupRule
  memberHabitNames: readonly string[]
}

const ALPHA_GOAL_COMPLETION_GROUP_SEEDS: Record<string, readonly GoalCompletionGroupSeed[]> = {
  [normalizeAlphaPortfolioName('Cybersecurity Career')]: [
    {
      name: 'Project Work',
      rule: 'complete_any_one',
      memberHabitNames: ['HabitSync Development', 'TraderForge', 'KeyPass'],
    },
  ],
}

export function resolveDefaultGoalCompletionGroupSeedsForTitle(
  goalTitle: string
): readonly GoalCompletionGroupSeed[] {
  return ALPHA_GOAL_COMPLETION_GROUP_SEEDS[normalizeAlphaPortfolioName(goalTitle)] ?? []
}

export function resolveAlphaGoalCompletionGroupConfigs(
  goalTitle: string,
  habitIdsByName: Record<string, string>
): Array<{
  id: string
  name: string
  rule: GoalCompletionGroupRule
  memberHabitIds: string[]
}> {
  return resolveDefaultGoalCompletionGroupSeedsForTitle(goalTitle).map((seed, index) => ({
    id: seed.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `completion-group-${index}`,
    name: seed.name,
    rule: seed.rule,
    memberHabitIds: seed.memberHabitNames
      .map((habitName) => habitIdsByName[habitName])
      .filter((habitId): habitId is string => Boolean(habitId)),
  }))
}
