import type { LogDisplayRecord } from '@/lib/analytics/types'
import { assembleDashboardFocusPipeline } from '@/lib/presentation/dashboard-focus-pipeline'
import { traceFocusInclusionForHabit } from '@/lib/focus/focus-engine'
import { resolveHabitExpectation } from '@/lib/habits/habit-expectation-defaults'
import type { TodaysFocusPresentation } from '@/lib/focus'
import type { DashboardNavigableSummary } from '@/lib/presentation/dashboard-portfolio-groups'
import type { GoalDashboardIndex } from '@/lib/goals/goal-dashboard'
import type { HabitRelationship } from '@/lib/habits/habit-relationship-types'
import type { CapacityContext } from '@/lib/capacity'
import { buildDashboardTodaysFocusRenderModel } from '@/lib/presentation/dashboard-todays-focus-render'
import { countCheckoffSessionsInCalendarWeek } from '@/lib/habits/checkoff-expectation-progress'
import { isExpectationWindowSatisfied } from '@/lib/habits/habit-expectation-progress'

import {
  isHabitExpectationSatisfied,
  resolveHabitExpectationSatisfiedForMember,
} from '@/lib/presentation/expectation-satisfaction'
import { listEquivalentClusters } from './graph'
import type {
  EquivalentClusterDirectionality,
  EquivalentClusterTrace,
  EquivalentMemberPropagation,
  HabitRow,
  RelationshipPropagationDivergence,
  RelationshipValidationInput,
  RelationshipValidationIssue,
} from './types'

function resolveDirectionality(input: {
  memberHabitIds: string[]
  relationships: RelationshipValidationInput['relationships']
}): EquivalentClusterDirectionality {
  if (input.memberHabitIds.length < 2) {
    return 'none'
  }

  let hasForward = false
  let hasReverse = false

  for (const left of input.memberHabitIds) {
    for (const right of input.memberHabitIds) {
      if (left === right) {
        continue
      }

      if (
        input.relationships.some(
          (relationship) =>
            relationship.relationshipType === 'equivalent' &&
            relationship.sourceHabitId === left &&
            relationship.targetHabitId === right
        )
      ) {
        hasForward = true
      }

      if (
        input.relationships.some(
          (relationship) =>
            relationship.relationshipType === 'equivalent' &&
            relationship.sourceHabitId === right &&
            relationship.targetHabitId === left
        )
      ) {
        hasReverse = true
      }
    }
  }

  if (hasForward && hasReverse) {
    return 'bidirectional'
  }
  if (hasForward || hasReverse) {
    return 'unidirectional'
  }

  return 'none'
}

function countDailyLogs(logs: readonly LogDisplayRecord[], referenceDate: string): number {
  return logs.filter((log) => log.date === referenceDate).length
}

function resolveDashboardSection(
  habitId: string,
  renderModel: ReturnType<typeof buildDashboardTodaysFocusRenderModel>
): EquivalentMemberPropagation['dashboardSection'] {
  if (renderModel.remaining.some((item) => item.habitId === habitId)) {
    return 'remaining'
  }
  if (renderModel.completedToday.some((item) => item.habitId === habitId)) {
    return 'completed_today'
  }
  if (renderModel.needsPlanning.some((item) => item.habitId === habitId)) {
    return 'needs_planning'
  }
  return null
}

function detectEquivalentPropagationDivergence(input: {
  members: EquivalentMemberPropagation[]
  anyMemberSatisfied: boolean
}): RelationshipPropagationDivergence | null {
  for (const member of input.members) {
    if (
      member.targetCount != null &&
      isExpectationWindowSatisfied(member.weeklyLogCount, member.targetCount) &&
      member.progressCount != null &&
      member.progressCount < member.targetCount
    ) {
      return {
        habitId: member.habitId,
        habitName: member.habitName,
        field: 'progressCount',
        expected: member.weeklyLogCount,
        actual: member.progressCount,
        module: 'src/lib/habits/checkoff-expectation-progress.ts',
        function: 'countCheckoffSessionsInCalendarWeek',
        reason:
          'Weekly log session count meets target but expectation evaluation progress count undercounts sessions.',
      }
    }

    if (
      member.progressCount != null &&
      member.targetCount != null &&
      isExpectationWindowSatisfied(member.progressCount, member.targetCount) &&
      !member.expectationSatisfied
    ) {
      return {
        habitId: member.habitId,
        habitName: member.habitName,
        field: 'expectationSatisfied',
        expected: true,
        actual: false,
        module: 'src/lib/presentation/expectation-satisfaction.ts',
        function: 'isHabitExpectationSatisfied',
        reason: 'Progress count meets target but expectation satisfaction is false.',
      }
    }

    if (
      member.progressCount != null &&
      member.targetCount != null &&
      member.evaluationState === 'satisfied' &&
      !member.expectationSatisfied
    ) {
      return {
        habitId: member.habitId,
        habitName: member.habitName,
        field: 'expectationSatisfied',
        expected: true,
        actual: false,
        module: 'src/lib/presentation/expectation-satisfaction.ts',
        function: 'resolveHabitExpectationSatisfiedForMember',
        reason: 'Evaluation state is satisfied but presentation satisfaction is false.',
      }
    }
  }

  if (input.anyMemberSatisfied) {
    for (const member of input.members) {
      if (!member.expectationSatisfied && member.focusRemaining) {
        return {
          habitId: member.habitId,
          habitName: member.habitName,
          field: 'focusRemaining',
          expected: false,
          actual: true,
          module: 'src/lib/focus/focus-engine.ts',
          function: 'isRedundantRemainingCandidate',
          reason:
            'Equivalent cluster has a satisfied sibling but this habit still appears in Remaining Focus.',
        }
      }
    }
  }

  for (const member of input.members) {
    const focusSection = member.focusRemaining
      ? 'remaining'
      : member.focusCompletedToday
        ? 'completed_today'
        : member.focusNeedsPlanning
          ? 'needs_planning'
          : null

    if (focusSection && member.dashboardSection && focusSection !== member.dashboardSection) {
      return {
        habitId: member.habitId,
        habitName: member.habitName,
        field: 'dashboardSection',
        expected: focusSection,
        actual: member.dashboardSection,
        module: 'src/lib/presentation/dashboard-todays-focus-render.ts',
        function: 'buildDashboardTodaysFocusRenderModel',
        reason: 'Dashboard render section diverged from Focus Engine output.',
      }
    }
  }

  return null
}

function buildDuplicateEdgePairs(input: {
  clusterMemberIds: string[]
  relationships: RelationshipValidationInput['relationships']
}): EquivalentClusterTrace['duplicateEdgePairs'] {
  const pairCounts = new Map<string, { sourceHabitId: string; targetHabitId: string; relationshipIds: string[] }>()

  for (const relationship of input.relationships) {
    if (relationship.relationshipType !== 'equivalent') {
      continue
    }

    if (
      !input.clusterMemberIds.includes(relationship.sourceHabitId) ||
      !input.clusterMemberIds.includes(relationship.targetHabitId)
    ) {
      continue
    }

    const key = `${relationship.sourceHabitId}::${relationship.targetHabitId}`
    const existing = pairCounts.get(key)
    if (existing) {
      existing.relationshipIds.push(relationship.id)
    } else {
      pairCounts.set(key, {
        sourceHabitId: relationship.sourceHabitId,
        targetHabitId: relationship.targetHabitId,
        relationshipIds: [relationship.id],
      })
    }
  }

  return [...pairCounts.values()].filter((pair) => pair.relationshipIds.length > 1)
}

function buildMemberPropagation(input: {
  habit: HabitRow
  summary: RelationshipValidationInput['platformSummaries'][number] | undefined
  logs: readonly LogDisplayRecord[]
  referenceDate: string
  timezone: string
  navigableSummaries: readonly DashboardNavigableSummary[]
  goalIndex: GoalDashboardIndex | null
  habits: readonly HabitRow[]
  relationships: readonly HabitRelationship[]
  capacity?: CapacityContext
  todaysFocusPresentation: TodaysFocusPresentation
  renderModel: ReturnType<typeof buildDashboardTodaysFocusRenderModel>
}): EquivalentMemberPropagation {
  const evaluation = input.summary?.habitHealth?.expectationEvaluation ?? null
  const expectation = resolveHabitExpectation(input.habit.archetype_config, input.habit.name)
  const expectationSatisfied = input.summary
    ? isHabitExpectationSatisfied(input.summary, input.referenceDate, { expectation })
    : false

  const focusTrace = traceFocusInclusionForHabit(
    {
      navigableSummaries: input.navigableSummaries,
      goalIndex: input.goalIndex,
      habits: input.habits,
      relationships: input.relationships,
      referenceDate: input.referenceDate,
      timezone: input.timezone,
      capacity: input.capacity,
    },
    input.habit.id
  )

  return {
    habitId: input.habit.id,
    habitName: input.habit.name,
    weeklyLogCount: countCheckoffSessionsInCalendarWeek([...input.logs], input.referenceDate),
    dailyLogCount: countDailyLogs(input.logs, input.referenceDate),
    progressCount: evaluation?.progressCount ?? null,
    targetCount: evaluation?.targetCount ?? null,
    evaluationState: evaluation?.state ?? null,
    expectationSatisfied,
    focusRemaining: focusTrace.inRemainingFocus,
    focusCompletedToday: focusTrace.inCompletedToday,
    focusNeedsPlanning: focusTrace.inNeedsPlanning,
    dashboardSection: resolveDashboardSection(input.habit.id, input.renderModel),
  }
}

export function validateEquivalentClusters(input: RelationshipValidationInput): {
  traces: EquivalentClusterTrace[]
  issues: RelationshipValidationIssue[]
} {
  const issues: RelationshipValidationIssue[] = []
  const habitById = new Map(input.habits.map((habit) => [habit.id, habit]))
  const summaryById = new Map(input.platformSummaries.map((summary) => [summary.habitId, summary]))
  const activeHabits = input.habits.filter((habit) => habit.is_active !== false)

  const focusPipeline = assembleDashboardFocusPipeline({
    summaries: input.platformSummaries,
    habits: input.habits,
    activeHabits,
    goalIndex: input.goalIndex,
    relationships: input.relationships,
    referenceDate: input.referenceDate,
    timezone: input.timezone,
    capacity: input.capacity,
  })

  const habitConfigById = new Map(input.habits.map((habit) => [habit.id, habit.archetype_config]))
  const renderModel = buildDashboardTodaysFocusRenderModel(
    focusPipeline.todaysFocusPresentation,
    input.referenceDate,
    habitConfigById
  )

  const clusters = listEquivalentClusters(input.relationships)
  const traces: EquivalentClusterTrace[] = clusters.map((cluster) => {
    const memberHabits = cluster.memberHabitIds
      .map((habitId) => habitById.get(habitId))
      .filter((habit): habit is HabitRow => Boolean(habit))

    const members = memberHabits.map((habit) =>
      buildMemberPropagation({
        habit,
        summary: summaryById.get(habit.id),
        logs: input.logsByHabitId.get(habit.id) ?? [],
        referenceDate: input.referenceDate,
        timezone: input.timezone,
        navigableSummaries: focusPipeline.navigableSummaries,
        goalIndex: input.goalIndex,
        habits: activeHabits,
        relationships: input.relationships,
        capacity: input.capacity,
        todaysFocusPresentation: focusPipeline.todaysFocusPresentation,
        renderModel,
      })
    )

    const weeklyLogsByHabitId = Object.fromEntries(
      members.map((member) => [member.habitId, member.weeklyLogCount])
    )
    const dailyLogsByHabitId = Object.fromEntries(
      members.map((member) => [member.habitId, member.dailyLogCount])
    )
    const combinedWeeklyLogs = members.reduce((total, member) => total + member.weeklyLogCount, 0)
    const combinedProgress = members.reduce(
      (total, member) => total + (member.progressCount ?? 0),
      0
    )
    const combinedTarget = members.find((member) => member.targetCount != null)?.targetCount ?? null
    const anyMemberSatisfied = members.some((member) => member.expectationSatisfied)
    const clusterSatisfiedViaFocus = members.some(
      (member) => member.focusCompletedToday || member.expectationSatisfied
    )

    const firstDivergence = detectEquivalentPropagationDivergence({
      members,
      anyMemberSatisfied,
    })

    if (firstDivergence) {
      issues.push({
        severity: 'error',
        category: 'propagation',
        code: 'equivalent_propagation_mismatch',
        message: firstDivergence.reason,
        relationshipIds: cluster.relationshipIds,
        habitIds: cluster.memberHabitIds,
        module: firstDivergence.module,
        recommendedFix: 'Trace the reported module/function and repair the first upstream divergence.',
      })
    }

    for (const member of members) {
      const canonicalSatisfied = resolveHabitExpectationSatisfiedForMember({
        platformSummary: summaryById.get(member.habitId) ?? null,
        habitName: member.habitName,
        archetypeConfig: habitById.get(member.habitId)?.archetype_config,
        referenceDate: input.referenceDate,
      })

      if (canonicalSatisfied !== member.expectationSatisfied) {
        issues.push({
          severity: 'error',
          category: 'propagation',
          code: 'expectation_mismatch',
          message: `Canonical expectation satisfaction diverged for ${member.habitName}.`,
          habitIds: [member.habitId],
          module: 'src/lib/presentation/expectation-satisfaction.ts',
          recommendedFix: 'Inspect resolveHabitExpectationSatisfiedForMember inputs for this habit.',
        })
      }
    }

    return {
      clusterId: cluster.clusterId,
      memberHabitIds: cluster.memberHabitIds,
      memberHabitNames: memberHabits.map((habit) => habit.name),
      relationshipIds: cluster.relationshipIds,
      directionality: resolveDirectionality({
        memberHabitIds: cluster.memberHabitIds,
        relationships: input.relationships,
      }),
      duplicateEdgePairs: buildDuplicateEdgePairs({
        clusterMemberIds: cluster.memberHabitIds,
        relationships: input.relationships,
      }),
      weeklyLogsByHabitId,
      combinedWeeklyLogs,
      dailyLogsByHabitId,
      members,
      equivalentAggregation: {
        combinedProgress,
        combinedTarget,
        anyMemberSatisfied,
        clusterSatisfiedViaFocus,
      },
      firstDivergence,
    }
  })

  return { traces, issues }
}
