import { buildAlternativeFulfillmentClusterLabel } from '@/lib/habits/alternative-fulfillment'
import {
  detectAlternativeFulfillmentCycles,
  listAlternativeFulfillmentClusters,
  resolveAlternativeFulfillmentProgress,
  validateAlternativeFulfillmentCluster,
} from '@/lib/habits/alternative-fulfillment'

import type {
  AlternativeFulfillmentClusterTrace,
  HabitRow,
  RelationshipPropagationDivergence,
  RelationshipValidationInput,
  RelationshipValidationIssue,
} from './types'

export function validateAlternativeFulfillmentClusters(input: RelationshipValidationInput): {
  traces: AlternativeFulfillmentClusterTrace[]
  issues: RelationshipValidationIssue[]
} {
  const issues: RelationshipValidationIssue[] = []
  const habitById = new Map(input.habits.map((habit) => [habit.id, habit]))
  const summaryById = new Map(input.platformSummaries.map((summary) => [summary.habitId, summary]))

  issues.push(
    ...detectAlternativeFulfillmentCycles(input.relationships).map((issue) => ({
      severity: 'error' as const,
      category: 'alternative_fulfillment' as const,
      code: issue.code,
      message: issue.message,
      relationshipIds: issue.relationshipIds,
      habitIds: issue.habitIds,
      module: 'src/lib/relationship-validation/validate-alternative-fulfillment.ts',
      recommendedFix: 'Remove or rewire alternative fulfillment edges so the graph stays acyclic.',
    }))
  )

  const clusters = listAlternativeFulfillmentClusters(input.relationships)
  const traces: AlternativeFulfillmentClusterTrace[] = clusters.map((cluster) => {
    const memberHabits = cluster.memberHabitIds
      .map((habitId) => habitById.get(habitId))
      .filter((habit): habit is HabitRow => Boolean(habit))

    const clusterIssues = validateAlternativeFulfillmentCluster({
      memberHabits,
      relationships: input.relationships,
    })

    for (const issue of clusterIssues) {
      issues.push({
        severity: 'error',
        category: 'alternative_fulfillment',
        code: issue.code,
        message: issue.message,
        relationshipIds: issue.relationshipIds,
        habitIds: issue.habitIds,
        module: 'src/lib/relationship-validation/validate-alternative-fulfillment.ts',
        recommendedFix: 'Align expectation and cadence across alternative fulfillment cluster members.',
      })
    }

    const progress = resolveAlternativeFulfillmentProgress({
      clusterId: cluster.clusterId,
      memberHabits,
      logsByHabitId: input.logsByHabitId,
      summariesByHabitId: summaryById,
      referenceDate: input.referenceDate,
    })

    const members = memberHabits.map((habit) => {
      const summary = summaryById.get(habit.id)
      const presentation = summary?.alternativeFulfillment
      const contributor = progress?.contributors.find((entry) => entry.habitId === habit.id)

      return {
        habitId: habit.id,
        habitName: habit.name,
        individualProgress: contributor?.individualProgress ?? 0,
        clusterProgress: presentation?.clusterProgress ?? progress?.clusterProgress ?? null,
        targetCount: presentation?.targetCount ?? progress?.targetProgress ?? null,
        evaluationState: summary?.habitHealth?.expectationEvaluation?.state ?? null,
        expectationSatisfied: presentation?.satisfied ?? false,
        isRepresentative: presentation?.isRepresentative ?? false,
      }
    })

    let firstDivergence: RelationshipPropagationDivergence | null = null

    if (progress && progress.satisfied) {
      for (const member of members) {
        if (!member.expectationSatisfied) {
          firstDivergence = {
            habitId: member.habitId,
            habitName: member.habitName,
            field: 'expectationSatisfied',
            expected: true,
            actual: false,
            module: 'src/lib/habits/apply-alternative-fulfillment-to-summaries.ts',
            function: 'enrichPlatformSummariesWithAlternativeFulfillment',
            reason:
              'Alternative fulfillment cluster is satisfied but member expectation state was not shared.',
          }
          break
        }
      }
    }

    if (firstDivergence) {
      issues.push({
        severity: 'error',
        category: 'propagation',
        code: 'alternative_fulfillment_propagation_mismatch',
        message: firstDivergence.reason,
        relationshipIds: cluster.relationshipIds,
        habitIds: cluster.memberHabitIds,
        module: firstDivergence.module,
        recommendedFix: 'Ensure shared fulfillment progress is applied to every cluster member.',
      })
    }

    return {
      clusterId: cluster.clusterId,
      clusterLabel: buildAlternativeFulfillmentClusterLabel(
        memberHabits.map((habit) => habit.name)
      ),
      memberHabitIds: cluster.memberHabitIds,
      memberHabitNames: memberHabits.map((habit) => habit.name),
      relationshipIds: cluster.relationshipIds,
      clusterProgress: progress?.clusterProgress ?? 0,
      targetProgress: progress?.targetProgress ?? null,
      satisfied: progress?.satisfied ?? false,
      aggregationType: progress?.aggregationType ?? 'sessions',
      members,
      firstDivergence,
    }
  })

  return { traces, issues }
}
