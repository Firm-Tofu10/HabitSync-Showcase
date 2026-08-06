import type { LogDisplayRecord } from '@/lib/analytics/types'
import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import { withSharedHabitPresentation } from '@/lib/archetypes/shared-habit-presentation'
import type { CapacityContext } from '@/lib/capacity/resolve-capacity-context'
import { resolveHabitVacationDateKeys } from '@/lib/capacity/resolve-capacity-context'
import { evaluateExpectationStreak, type ConsistencyStreakResult } from '@/lib/consistency'
import type { Database } from '@/lib/database.types'
import { buildExpectationHealthInput } from '@/lib/health/build-expectation-health-input'
import { evaluateExpectationHealth } from '@/lib/health/expectation-health'
import { toArchetypeHealthScore } from '@/lib/health/legacy-score'
import type { HabitRelationship } from '@/lib/habits/habit-relationship-types'
import {
  buildAlternativeFulfillmentClusterLabel,
  listAlternativeFulfillmentClusters,
  resolveAlternativeFulfillmentPooledDateKeys,
  resolveAlternativeFulfillmentProgress,
  type AlternativeFulfillmentAggregationType,
  type AlternativeFulfillmentPresentation,
} from '@/lib/habits/alternative-fulfillment'
import { buildAlternativeFulfillmentCoachingAugmentation } from '@/lib/coaching/alternative-fulfillment-coaching'
import { resolveSharedStreakContributionForCluster } from '@/lib/presentation/resolve-shared-streak-contribution'

type HabitRow = Database['public']['Tables']['habits']['Row']

function patchSummaryExpectationEvaluation(input: {
  summary: HabitPlatformSummary
  habit: HabitRow
  referenceDate: string
  clusterProgress: number
  alternativeFulfillment: AlternativeFulfillmentPresentation
}): HabitPlatformSummary {
  const healthInput = buildExpectationHealthInput({
    habitName: input.habit.name,
    archetypeId: input.summary.archetypeId,
    archetypeConfig: input.habit.archetype_config,
    referenceDate: input.referenceDate,
    activeDaysThisWeek: input.summary.habitConsistency?.activeDaysThisWeek ?? 0,
    weekCount: input.clusterProgress,
    completionRate7d: input.summary.habitConsistency?.attendanceRate7d,
    activeToday: input.summary.habitConsistency?.lastActiveDate === input.referenceDate,
  })

  const expectationEvaluation = evaluateExpectationHealth(
    healthInput,
    input.referenceDate,
    input.summary.archetypeId
  )

  const habitHealth = {
    ...input.summary.habitHealth,
    expectationEvaluation,
  }

  const coachingAugmentation = buildAlternativeFulfillmentCoachingAugmentation({
    clusterLabel: input.alternativeFulfillment.clusterLabel,
    satisfied: input.alternativeFulfillment.satisfied,
    contributors: input.alternativeFulfillment.contributors,
    clusterProgress: input.alternativeFulfillment.clusterProgress,
    targetCount: input.alternativeFulfillment.targetCount,
  })

  const habitCoaching = coachingAugmentation
    ? {
        ...input.summary.habitCoaching,
        dailySummary: {
          ...input.summary.habitCoaching.dailySummary,
          primarySummary:
            coachingAugmentation.primarySummary ??
            input.summary.habitCoaching.dailySummary.primarySummary,
          recommendedFocus:
            coachingAugmentation.recommendedFocus ??
            input.summary.habitCoaching.dailySummary.recommendedFocus,
        },
      }
    : input.summary.habitCoaching

  return {
    ...input.summary,
    habitHealth,
    health: toArchetypeHealthScore(habitHealth),
    habitCoaching,
    alternativeFulfillment: input.alternativeFulfillment,
  }
}

/**
 * Recomputes a cluster member's canonical (window-based) Streak using pooled
 * cluster evidence — Consistency Contract C8 ("relationship resolution
 * should occur before Consistency evaluation... Consistency should receive
 * already-resolved expectation progress rather than independently
 * evaluating each relationship member").
 *
 * The engine itself stays relationship-agnostic: it only ever sees a plain
 * `activeDateKeys` array via `evaluateExpectationStreak`, with no knowledge
 * of clusters or pooling — this function (relationship composition) owns
 * the pooling and is the only caller that resolves it before evaluation.
 *
 * Scoped to `'days'`-aggregation clusters — see
 * `resolveAlternativeFulfillmentPooledDateKeys` for why `'sessions'` /
 * `'minutes'` clusters are intentionally not recomputed here.
 */
function recomputePooledConsistencyStreak(input: {
  existingStreak: ConsistencyStreakResult
  pooledDateKeys: string[]
  vacationDateKeys?: string[]
  referenceDate: string
}): ConsistencyStreakResult {
  const result = evaluateExpectationStreak(input.pooledDateKeys, {
    referenceDate: input.referenceDate,
    frequency: input.existingStreak.frequency,
    targetCount: input.existingStreak.targetCount,
    vacationDateKeys: input.vacationDateKeys,
  })

  return {
    frequency: result.frequency,
    targetCount: result.targetCount,
    currentStreak: result.currentStreak,
    longestStreak: result.longestStreak,
    currentWindowSatisfied: result.currentWindowSatisfied,
    currentWindowProgressCount: result.currentWindowProgressCount,
    vacationWindowsExcluded: result.vacationWindowsExcluded,
  }
}

function patchSummaryConsistencyStreak(input: {
  summary: HabitPlatformSummary
  habitId: string
  pooledDateKeys: string[]
  capacity?: CapacityContext
  referenceDate: string
}): HabitPlatformSummary {
  const existingStreak = input.summary.habitConsistency.consistencyStreak
  if (!existingStreak) {
    // No expectationWindow configured for this habit — nothing to pool.
    return input.summary
  }

  const consistencyStreak = recomputePooledConsistencyStreak({
    existingStreak,
    pooledDateKeys: input.pooledDateKeys,
    vacationDateKeys: input.capacity
      ? resolveHabitVacationDateKeys(input.habitId, input.capacity)
      : undefined,
    referenceDate: input.referenceDate,
  })

  return {
    ...input.summary,
    habitConsistency: {
      ...input.summary.habitConsistency,
      consistencyStreak,
    },
  }
}

export function enrichPlatformSummariesWithAlternativeFulfillment(input: {
  summaries: readonly HabitPlatformSummary[]
  habits: readonly HabitRow[]
  relationships: readonly HabitRelationship[]
  logsByHabitId: ReadonlyMap<string, readonly LogDisplayRecord[]>
  referenceDate: string
  /** Optional — when supplied, pooled canonical Streaks stay vacation-transparent (Contract C9). */
  capacity?: CapacityContext
}): HabitPlatformSummary[] {
  const habitById = new Map(input.habits.map((habit) => [habit.id, habit]))
  const summaryById = new Map(input.summaries.map((summary) => [summary.habitId, summary]))
  const clusters = listAlternativeFulfillmentClusters(input.relationships)

  if (clusters.length === 0) {
    return [...input.summaries]
  }

  const patchedById = new Map(summaryById)

  for (const cluster of clusters) {
    const memberHabits = cluster.memberHabitIds
      .map((habitId) => habitById.get(habitId))
      .filter((habit): habit is HabitRow => Boolean(habit))

    const clusterProgress = resolveAlternativeFulfillmentProgress({
      clusterId: cluster.clusterId,
      memberHabits,
      logsByHabitId: input.logsByHabitId,
      summariesByHabitId: summaryById,
      referenceDate: input.referenceDate,
    })

    if (!clusterProgress) {
      continue
    }

    const clusterLabel = buildAlternativeFulfillmentClusterLabel(clusterProgress.memberHabitNames)
    const pooledDateKeys = resolvePooledDateKeysForAggregation({
      aggregationType: clusterProgress.aggregationType,
      memberHabits,
      logsByHabitId: input.logsByHabitId,
    })

    // Presentation-only shared-streak attribution. Aggregation strategy selects
    // period identity (days vs session windows); Consistency owns streak walks.
    // Does not patch habitConsistency.currentStreak.
    const clusterVacationDateKeys = input.capacity
      ? resolveClusterVacationDateKeys(memberHabits, input.capacity)
      : undefined
    const streakContribution =
      resolveSharedStreakContributionForCluster({
        memberHabits,
        logsByHabitId: input.logsByHabitId,
        referenceDate: input.referenceDate,
        aggregationType: clusterProgress.aggregationType,
        vacationDateKeys: clusterVacationDateKeys,
      }) ?? undefined

    for (const habit of memberHabits) {
      const summary = patchedById.get(habit.id)
      if (!summary) {
        continue
      }

      const alternativeFulfillment: AlternativeFulfillmentPresentation = {
        clusterId: clusterProgress.clusterId,
        clusterLabel,
        clusterProgress: clusterProgress.clusterProgress,
        targetCount: clusterProgress.targetProgress,
        satisfied: clusterProgress.satisfied,
        isRepresentative: habit.id === clusterProgress.representativeHabitId,
        contributors: clusterProgress.contributors,
        aggregationType: clusterProgress.aggregationType,
        streakContribution,
      }

      const patchedSummary = patchSummaryExpectationEvaluation({
        summary,
        habit,
        referenceDate: input.referenceDate,
        clusterProgress: clusterProgress.clusterProgress,
        alternativeFulfillment,
      })

      patchedById.set(
        habit.id,
        pooledDateKeys
          ? patchSummaryConsistencyStreak({
              summary: patchedSummary,
              habitId: habit.id,
              pooledDateKeys,
              capacity: input.capacity,
              referenceDate: input.referenceDate,
            })
          : patchedSummary
      )
    }
  }

  return input.summaries.map((summary) => {
    const patched = patchedById.get(summary.habitId) ?? summary
    if (patched === summary) {
      return summary
    }
    return withSharedHabitPresentation(patched)
  })
}

function resolvePooledDateKeysForAggregation(input: {
  aggregationType: AlternativeFulfillmentAggregationType
  memberHabits: readonly HabitRow[]
  logsByHabitId: ReadonlyMap<string, readonly LogDisplayRecord[]>
}): string[] | null {
  if (input.aggregationType !== 'days') {
    return null
  }

  return resolveAlternativeFulfillmentPooledDateKeys({
    memberHabits: input.memberHabits,
    logsByHabitId: input.logsByHabitId,
  })
}

function resolveClusterVacationDateKeys(
  memberHabits: readonly HabitRow[],
  capacity: CapacityContext
): string[] {
  const dateKeys = new Set<string>()
  for (const habit of memberHabits) {
    for (const dateKey of resolveHabitVacationDateKeys(habit.id, capacity)) {
      dateKeys.add(dateKey)
    }
  }
  return [...dateKeys].sort((left, right) => left.localeCompare(right))
}
