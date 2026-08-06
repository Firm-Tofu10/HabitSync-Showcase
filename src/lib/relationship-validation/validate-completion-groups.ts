import { parseGoalConfig } from '@/lib/goals/goal-completion-groups'
import { resolveHabitExpectationSatisfiedForMember } from '@/lib/presentation/expectation-satisfaction'

import type {
  CompletionGroupConfigLike,
  CompletionGroupValidationTrace,
  HabitRow,
  RelationshipPropagationDivergence,
  RelationshipValidationInput,
  RelationshipValidationIssue,
} from './types'

function collectCompletionGroupConfigs(input: {
  goals: RelationshipValidationInput['goals']
  goalHabitMap: RelationshipValidationInput['goalHabitMap']
}): CompletionGroupConfigLike[] {
  const groups: CompletionGroupConfigLike[] = []

  for (const goal of input.goals) {
    const config = parseGoalConfig(goal.config)
    for (const group of config.completionGroups ?? []) {
      groups.push({
        id: group.id,
        name: group.name,
        memberHabitIds: group.memberHabitIds,
        goalId: goal.id,
        goalTitle: goal.title,
      })
    }
  }

  return groups
}

function detectCompletionGroupDivergence(input: {
  group: CompletionGroupConfigLike
  memberExpectationSatisfied: Record<string, boolean>
  presentation: {
    satisfiedToday: boolean
    satisfiedByHabitId: string | null
  } | null
}): RelationshipPropagationDivergence | null {
  const anyMemberSatisfied = Object.values(input.memberExpectationSatisfied).some(Boolean)

  if (!input.presentation) {
    return null
  }

  if (anyMemberSatisfied && !input.presentation.satisfiedToday) {
    return {
      habitId: input.presentation.satisfiedByHabitId ?? input.group.memberHabitIds[0] ?? 'unknown',
      habitName: input.group.name,
      field: 'completionGroup.satisfiedToday',
      expected: true,
      actual: false,
      module: 'src/lib/goals/goal-completion-groups.ts',
      function: 'composeGoalCompletionGroupsPresentation',
      reason: 'At least one group member is expectation-satisfied but the group is not satisfied today.',
    }
  }

  if (!anyMemberSatisfied && input.presentation.satisfiedToday) {
    return {
      habitId: input.presentation.satisfiedByHabitId ?? input.group.memberHabitIds[0] ?? 'unknown',
      habitName: input.group.name,
      field: 'completionGroup.satisfiedToday',
      expected: false,
      actual: true,
      module: 'src/lib/goals/goal-completion-groups.ts',
      function: 'composeGoalCompletionGroupsPresentation',
      reason: 'Completion group is satisfied but no member passed expectation satisfaction.',
    }
  }

  return null
}

export function validateCompletionGroups(input: RelationshipValidationInput): {
  traces: CompletionGroupValidationTrace[]
  issues: RelationshipValidationIssue[]
} {
  const issues: RelationshipValidationIssue[] = []
  const habitIds = new Set(input.habits.map((habit) => habit.id))
  const habitById = new Map(input.habits.map((habit) => [habit.id, habit]))
  const summaryById = new Map(input.platformSummaries.map((summary) => [summary.habitId, summary]))
  const configs = collectCompletionGroupConfigs({
    goals: input.goals,
    goalHabitMap: input.goalHabitMap,
  })

  const presentationByGroupId = new Map<string, {
    satisfiedToday: boolean
    satisfiedByHabitId: string | null
  }>()

  if (input.goalIndex) {
    for (const portfolio of input.goalIndex.summaries) {
      for (const group of portfolio.completionGroups) {
        presentationByGroupId.set(group.id, {
          satisfiedToday: group.satisfiedToday,
          satisfiedByHabitId: group.satisfiedByHabitId,
        })
      }
    }
  }

  const traces: CompletionGroupValidationTrace[] = configs.map((group) => {
    for (const memberHabitId of group.memberHabitIds) {
      if (!habitIds.has(memberHabitId)) {
        issues.push({
          severity: 'error',
          category: 'completion_group',
          code: 'completion_group_member_not_found',
          message: `Completion group "${group.name}" references missing habit ${memberHabitId}.`,
          goalIds: [group.goalId],
          habitIds: [memberHabitId],
          module: 'src/lib/relationship-validation/validate-completion-groups.ts',
          recommendedFix: 'Remove the missing member or restore the habit in the portfolio.',
        })
      }
    }

    const memberExpectationSatisfied: Record<string, boolean> = {}
    for (const memberHabitId of group.memberHabitIds) {
      const habit = habitById.get(memberHabitId)
      const summary = summaryById.get(memberHabitId)
      memberExpectationSatisfied[memberHabitId] = resolveHabitExpectationSatisfiedForMember({
        platformSummary: summary ?? null,
        habitName: habit?.name ?? memberHabitId,
        archetypeConfig: habit?.archetype_config,
        referenceDate: input.referenceDate,
      })
    }

    const presentation = presentationByGroupId.get(group.id) ?? null
    const firstDivergence = detectCompletionGroupDivergence({
      group,
      memberExpectationSatisfied,
      presentation,
    })

    if (firstDivergence) {
      issues.push({
        severity: 'error',
        category: 'propagation',
        code: 'completion_group_propagation_mismatch',
        message: firstDivergence.reason,
        goalIds: [group.goalId],
        habitIds: group.memberHabitIds,
        module: firstDivergence.module,
        recommendedFix: 'Inspect completion group presentation against member expectation satisfaction.',
      })
    }

    return {
      groupId: group.id,
      groupName: group.name,
      goalId: group.goalId,
      goalTitle: group.goalTitle,
      memberHabitIds: group.memberHabitIds,
      satisfiedToday: presentation?.satisfiedToday ?? false,
      satisfiedByHabitId: presentation?.satisfiedByHabitId ?? null,
      memberExpectationSatisfied,
      firstDivergence,
    }
  })

  return { traces, issues }
}
