import type { LogDisplayRecord } from '@/lib/analytics/types'
import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import type { Database } from '@/lib/database.types'
import { filterCheckoffSuccessfulLogs } from '@/lib/habits/checkoff-completion-outcome'
import { countCheckoffSessionsInCalendarWeek } from '@/lib/habits/checkoff-expectation-progress'
import { resolveHabitExpectation } from '@/lib/habits/habit-expectation-defaults'
import type { HabitExpectation } from '@/lib/habits/habit-expectation'
import { isExpectationWindowSatisfied } from '@/lib/habits/habit-expectation-progress'
import { extractTrainingDates } from '@/lib/human-performance/training-dates'

import type { HabitRelationship } from './habit-relationship-types'

type HabitRow = Database['public']['Tables']['habits']['Row']

export type AlternativeFulfillmentAggregationType = 'sessions' | 'minutes' | 'days'

export type AlternativeFulfillmentContributor = {
  habitId: string
  habitName: string
  individualProgress: number
}

export type AlternativeFulfillmentProgress = {
  clusterId: string
  memberHabitIds: string[]
  memberHabitNames: string[]
  clusterProgress: number
  targetProgress: number
  satisfied: boolean
  aggregationType: AlternativeFulfillmentAggregationType
  contributors: AlternativeFulfillmentContributor[]
  representativeHabitId: string
  expectation: HabitExpectation
}

/**
 * Presentation-only shared-streak activity composition (see
 * `src/lib/presentation/shared-streak-contribution.ts`). Attached for
 * `'days'` and `'sessions'` aggregation clusters when a shared streak exists.
 */
export type AlternativeFulfillmentStreakContribution = {
  /** Shared streak length (periods); unit is `periodUnit`. */
  sharedStreakDays: number
  periodUnit: 'day' | 'week'
  /** Unit for contribution row counts (independent of streak period unit). */
  activityUnit: 'session' | 'day'
  rows: Array<{
    key: string
    label: string
    /** Activity count inside the shared streak. */
    days: number
    percent: number
    kind: 'member'
  }>
}

export type AlternativeFulfillmentPresentation = {
  clusterId: string
  clusterLabel: string
  clusterProgress: number
  targetCount: number
  satisfied: boolean
  isRepresentative: boolean
  contributors: AlternativeFulfillmentContributor[]
  aggregationType: AlternativeFulfillmentAggregationType
  /**
   * Activity composition inside the shared streak (per-member session/day
   * counts). Presentation metadata only — does not alter Consistency Engine
   * output or shared streak length.
   */
  streakContribution?: AlternativeFulfillmentStreakContribution
}

export type AlternativeFulfillmentClusterValidationIssue = {
  code: string
  message: string
  habitIds: string[]
  relationshipIds: string[]
}

function buildUnionFindClusters(
  relationships: readonly HabitRelationship[],
  relationshipType: HabitRelationship['relationshipType']
): Map<string, string> {
  const parent = new Map<string, string>()

  function find(habitId: string): string {
    const existing = parent.get(habitId)
    if (!existing || existing === habitId) {
      parent.set(habitId, habitId)
      return habitId
    }
    const root = find(existing)
    parent.set(habitId, root)
    return root
  }

  function union(leftId: string, rightId: string): void {
    const leftRoot = find(leftId)
    const rightRoot = find(rightId)
    if (leftRoot !== rightRoot) {
      parent.set(rightRoot, leftRoot)
    }
  }

  for (const relationship of relationships) {
    if (relationship.relationshipType !== relationshipType) {
      continue
    }
    union(relationship.sourceHabitId, relationship.targetHabitId)
  }

  const clusterByHabit = new Map<string, string>()
  for (const habitId of parent.keys()) {
    clusterByHabit.set(habitId, find(habitId))
  }

  return clusterByHabit
}

export function buildAlternativeFulfillmentClusters(
  relationships: readonly HabitRelationship[]
): Map<string, string> {
  return buildUnionFindClusters(relationships, 'alternative_fulfillment')
}

export function listAlternativeFulfillmentClusterMembers(
  habitId: string,
  relationships: readonly HabitRelationship[]
): string[] {
  const clusterByHabit = buildAlternativeFulfillmentClusters(relationships)
  const root = clusterByHabit.get(habitId) ?? habitId
  const members = new Set<string>([habitId])

  for (const [memberId, clusterRoot] of clusterByHabit.entries()) {
    if (clusterRoot === root) {
      members.add(memberId)
    }
  }

  return [...members].sort((left, right) => left.localeCompare(right))
}

export function listAlternativeFulfillmentClusters(
  relationships: readonly HabitRelationship[]
): Array<{ clusterId: string; memberHabitIds: string[]; relationshipIds: string[] }> {
  const clusterByHabit = buildAlternativeFulfillmentClusters(relationships)
  const clusterIds = new Set(clusterByHabit.values())
  const altRelationships = relationships.filter(
    (relationship) => relationship.relationshipType === 'alternative_fulfillment'
  )

  return [...clusterIds]
    .map((clusterId) => {
      const memberHabitIds = [...clusterByHabit.entries()]
        .filter(([, root]) => root === clusterId)
        .map(([habitId]) => habitId)
        .sort((left, right) => left.localeCompare(right))

      const relationshipIds = altRelationships
        .filter((relationship) => {
          const sourceRoot = clusterByHabit.get(relationship.sourceHabitId)
          const targetRoot = clusterByHabit.get(relationship.targetHabitId)
          return sourceRoot === clusterId && targetRoot === clusterId
        })
        .map((relationship) => relationship.id)

      return { clusterId, memberHabitIds, relationshipIds }
    })
    .filter((cluster) => cluster.memberHabitIds.length > 1)
}

function resolveAggregationType(
  expectation: HabitExpectation,
  archetypeId: string
): AlternativeFulfillmentAggregationType {
  if (expectation.frequency === 'daily' || expectation.frequency === 'workdays') {
    return 'days'
  }

  if (
    expectation.frequency === 'weekly' &&
    archetypeId === 'learning' &&
    expectation.targetCount >= 15
  ) {
    return 'minutes'
  }

  return 'sessions'
}

function resolveIndividualProgress(input: {
  habit: HabitRow
  logs: readonly LogDisplayRecord[]
  referenceDate: string
  aggregationType: AlternativeFulfillmentAggregationType
  summary?: HabitPlatformSummary
}): number {
  switch (input.aggregationType) {
    case 'minutes':
      return input.summary?.habitHealth?.expectationEvaluation?.progressCount ?? 0
    case 'days': {
      const dates = new Set(
        extractTrainingDates(filterCheckoffSuccessfulLogs([...input.logs]))
      )
      return dates.size
    }
    case 'sessions':
    default:
      return countCheckoffSessionsInCalendarWeek([...input.logs], input.referenceDate)
  }
}

/**
 * Display-face for Completed Today / Dashboard cards — not relationship ownership.
 * Prefer the habit that contributed the most cluster progress so the card title
 * matches what satisfied the shared expectation. Alphabetical name is the tie-break.
 */
function chooseRepresentativeHabitId(input: {
  memberHabitIds: string[]
  habitById: Map<string, HabitRow>
  contributors: AlternativeFulfillmentContributor[]
}): string {
  const progressById = new Map(
    input.contributors.map((contributor) => [contributor.habitId, contributor.individualProgress])
  )

  return [...input.memberHabitIds].sort((left, right) => {
    const leftProgress = progressById.get(left) ?? 0
    const rightProgress = progressById.get(right) ?? 0
    if (rightProgress !== leftProgress) {
      return rightProgress - leftProgress
    }
    const leftName = input.habitById.get(left)?.name ?? left
    const rightName = input.habitById.get(right)?.name ?? right
    return leftName.localeCompare(rightName)
  })[0]
}

export function validateAlternativeFulfillmentCluster(input: {
  memberHabits: readonly HabitRow[]
  relationships: readonly HabitRelationship[]
}): AlternativeFulfillmentClusterValidationIssue[] {
  const issues: AlternativeFulfillmentClusterValidationIssue[] = []
  if (input.memberHabits.length < 2) {
    return issues
  }

  const expectations = input.memberHabits.map((habit) =>
    resolveHabitExpectation(habit.archetype_config, habit.name)
  )
  const cadences = input.memberHabits.map(
    (habit) => JSON.stringify(habit.archetype_config ?? {})
  )

  const reference = expectations[0]
  const mixedExpectations = expectations.some(
    (expectation) =>
      expectation.frequency !== reference.frequency ||
      expectation.targetCount !== reference.targetCount
  )

  if (mixedExpectations) {
    issues.push({
      code: 'mixed_expectation_types',
      message: 'Alternative fulfillment cluster members must share the same expectation frequency and target.',
      habitIds: input.memberHabits.map((habit) => habit.id),
      relationshipIds: input.relationships
        .filter((relationship) => relationship.relationshipType === 'alternative_fulfillment')
        .map((relationship) => relationship.id),
    })
  }

  const mixedCadence = cadences.some((cadence) => cadence !== cadences[0])
  if (mixedCadence) {
    issues.push({
      code: 'mixed_cadence',
      message: 'Alternative fulfillment cluster members must share compatible portfolio cadence.',
      habitIds: input.memberHabits.map((habit) => habit.id),
      relationshipIds: input.relationships
        .filter((relationship) => relationship.relationshipType === 'alternative_fulfillment')
        .map((relationship) => relationship.id),
    })
  }

  return issues
}

export function detectAlternativeFulfillmentCycles(
  relationships: readonly HabitRelationship[]
): AlternativeFulfillmentClusterValidationIssue[] {
  const edges = relationships.filter(
    (relationship) => relationship.relationshipType === 'alternative_fulfillment'
  )
  const adjacency = new Map<string, Set<string>>()

  for (const edge of edges) {
    if (!adjacency.has(edge.sourceHabitId)) {
      adjacency.set(edge.sourceHabitId, new Set())
    }
    if (!adjacency.has(edge.targetHabitId)) {
      adjacency.set(edge.targetHabitId, new Set())
    }
    adjacency.get(edge.sourceHabitId)!.add(edge.targetHabitId)
    adjacency.get(edge.targetHabitId)!.add(edge.sourceHabitId)
  }

  const issues: AlternativeFulfillmentClusterValidationIssue[] = []
  const visiting = new Set<string>()
  const visited = new Set<string>()

  function dfs(node: string, parent: string | null, path: string[]): void {
    if (visiting.has(node)) {
      issues.push({
        code: 'alternative_fulfillment_cycle',
        message: `Alternative fulfillment cycle detected: ${[...path, node].join(' → ')}.`,
        habitIds: [...path, node],
        relationshipIds: edges.map((edge) => edge.id),
      })
      return
    }
    if (visited.has(node)) {
      return
    }

    visiting.add(node)
    for (const next of adjacency.get(node) ?? []) {
      if (next === parent) {
        continue
      }
      dfs(next, node, [...path, node])
    }
    visiting.delete(node)
    visited.add(node)
  }

  for (const node of adjacency.keys()) {
    if (!visited.has(node)) {
      dfs(node, null, [])
    }
  }

  return issues
}

export function resolveAlternativeFulfillmentProgress(input: {
  clusterId: string
  memberHabits: readonly HabitRow[]
  logsByHabitId: ReadonlyMap<string, readonly LogDisplayRecord[]>
  summariesByHabitId?: ReadonlyMap<string, HabitPlatformSummary>
  referenceDate: string
}): AlternativeFulfillmentProgress | null {
  if (input.memberHabits.length < 2) {
    return null
  }

  const referenceHabit = input.memberHabits[0]
  const expectation = resolveHabitExpectation(
    referenceHabit.archetype_config,
    referenceHabit.name
  )
  const aggregationType = resolveAggregationType(
    expectation,
    referenceHabit.activity_archetype_id ?? 'custom'
  )

  const contributors: AlternativeFulfillmentContributor[] = input.memberHabits.map((habit) => {
    const logs = input.logsByHabitId.get(habit.id) ?? []
    const summary = input.summariesByHabitId?.get(habit.id)
    const individualProgress = resolveIndividualProgress({
      habit,
      logs,
      referenceDate: input.referenceDate,
      aggregationType,
      summary,
    })

    return {
      habitId: habit.id,
      habitName: habit.name,
      individualProgress,
    }
  })

  const clusterProgress = contributors.reduce(
    (total, contributor) => total + contributor.individualProgress,
    0
  )
  const targetProgress = expectation.targetCount
  const habitById = new Map(input.memberHabits.map((habit) => [habit.id, habit]))

  return {
    clusterId: input.clusterId,
    memberHabitIds: input.memberHabits.map((habit) => habit.id),
    memberHabitNames: input.memberHabits.map((habit) => habit.name),
    clusterProgress,
    targetProgress,
    satisfied: isExpectationWindowSatisfied(clusterProgress, targetProgress),
    aggregationType,
    contributors,
    representativeHabitId: chooseRepresentativeHabitId({
      memberHabitIds: input.memberHabits.map((habit) => habit.id),
      habitById,
      contributors,
    }),
    expectation,
  }
}

export function buildAlternativeFulfillmentClusterLabel(memberNames: readonly string[]): string {
  return [...memberNames].sort((left, right) => left.localeCompare(right)).join(' / ')
}

/**
 * Pooled evidence date keys across every cluster member — Consistency Contract
 * C8 ("relationship resolution should occur before Consistency evaluation").
 *
 * Scoped to `'days'` aggregation clusters only (daily/workdays expectations,
 * e.g. Podcast/Audiobook). The canonical (window-based) Streak evaluates
 * "N qualifying days within a window," which a simple date-key union
 * faithfully pools across members. `'sessions'` and `'minutes'` aggregation
 * (weekly session-count or duration targets) would require reconstructing
 * pooled per-week totals across the member's entire history, not just a
 * union of days — a materially different, harder problem this composition
 * unit intentionally does not attempt. Callers must check `aggregationType`
 * before using this for canonical-streak recomputation.
 */
export function resolveAlternativeFulfillmentPooledDateKeys(input: {
  memberHabits: readonly HabitRow[]
  logsByHabitId: ReadonlyMap<string, readonly LogDisplayRecord[]>
}): string[] {
  const pooled = new Set<string>()

  for (const habit of input.memberHabits) {
    const logs = input.logsByHabitId.get(habit.id) ?? []
    for (const date of extractTrainingDates(filterCheckoffSuccessfulLogs([...logs]))) {
      pooled.add(date)
    }
  }

  return [...pooled].sort((left, right) => left.localeCompare(right))
}
