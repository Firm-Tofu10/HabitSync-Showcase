import { isHabitExpectedOnDashboardToday } from '@/lib/alpha/portfolio-cadence-presentation'
import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import type { CapacityContext } from '@/lib/capacity'
import { isHabitExpectationPausedByCapacity } from '@/lib/capacity'
import type { Database } from '@/lib/database.types'
import type { GoalCompletionGroupPresentation } from '@/lib/goals/goal-completion-groups'
import type { GoalDashboardIndex } from '@/lib/goals/goal-dashboard'
import {
  buildAlternativeFulfillmentClusterLabel,
  buildAlternativeFulfillmentClusters,
  listAlternativeFulfillmentClusterMembers,
} from '@/lib/habits/alternative-fulfillment'
import { resolveHabitExpectation } from '@/lib/habits/habit-expectation-defaults'
import type { HabitExpectationPriority } from '@/lib/habits/habit-expectation'
import type { HabitRelationship } from '@/lib/habits/habit-relationship-types'
import {
  hasDashboardLoggedToday,
  type DashboardNavigableSummary,
} from '@/lib/presentation/dashboard-portfolio-groups'
import {
  hasHabitDayRequirementsComplete,
  resolveHabitDayRequirementEvaluation,
} from '@/lib/presentation/habit-day-requirement-presentation'
import { presentExpectationAwareFocusRecommendation } from '@/lib/presentation/expectation-status-messaging'
import type { TodaysFocusProgressSummary } from '@/lib/presentation/dashboard-today-completion'

import {
  isHabitExpectationImpossible,
  resolveFocusPlanningGuidance,
  resolveFocusPlanningHeadline,
  resolveFocusPlanningPeriodLabel,
  resolveFocusPlanningSectionLabel,
} from './focus-planning-presentation'
import {
  TODAYS_FOCUS_MAX,
  TODAYS_FOCUS_MIN,
  type AlternativeFulfillmentFocusDetail,
  type FocusPlanningRecommendation,
  type FocusRecommendation,
  type FocusRecommendationReason,
  type TodaysFocusPresentation,
} from './focus-recommendation'

type HabitRow = Database['public']['Tables']['habits']['Row']

export type FocusEngineInput = {
  navigableSummaries: readonly DashboardNavigableSummary[]
  goalIndex: GoalDashboardIndex | null
  habits: readonly HabitRow[]
  relationships: readonly HabitRelationship[]
  referenceDate: string
  timezone: string
  capacity?: CapacityContext
}

type FocusCandidate = {
  habitId: string
  navigable: DashboardNavigableSummary
  habit: HabitRow
  priorityScore: number
  reason: FocusRecommendationReason
  recommendation: string
  goalDisplayOrder: number
  completionGroupId: string | null
  equivalenceClusterKey: string | null
  alternativeFulfillmentClusterKey: string | null
}

function habitLookup(habits: readonly HabitRow[]): Map<string, HabitRow> {
  return new Map(habits.map((habit) => [habit.id, habit]))
}

function compareCandidates(left: FocusCandidate, right: FocusCandidate): number {
  if (left.priorityScore !== right.priorityScore) {
    return left.priorityScore - right.priorityScore
  }
  if (left.goalDisplayOrder !== right.goalDisplayOrder) {
    return left.goalDisplayOrder - right.goalDisplayOrder
  }
  return left.navigable.summary.habitName.localeCompare(right.navigable.summary.habitName)
}

function buildEquivalenceClusters(
  relationships: readonly HabitRelationship[]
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
    if (relationship.relationshipType !== 'equivalent') {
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

function collectCompletionGroups(
  goalIndex: GoalDashboardIndex | null
): {
  groupByHabitId: Map<string, GoalCompletionGroupPresentation>
  groups: GoalCompletionGroupPresentation[]
} {
  const groupByHabitId = new Map<string, GoalCompletionGroupPresentation>()
  const groups: GoalCompletionGroupPresentation[] = []

  if (!goalIndex) {
    return { groupByHabitId, groups }
  }

  for (const portfolio of goalIndex.summaries) {
    for (const group of portfolio.completionGroups) {
      groups.push(group)
      for (const member of group.members) {
        groupByHabitId.set(member.habitId, group)
      }
    }
  }

  return { groupByHabitId, groups }
}

function buildGoalDisplayOrderMap(goalIndex: GoalDashboardIndex | null): Map<string, number> {
  const map = new Map<string, number>()
  if (!goalIndex) {
    return map
  }

  for (const portfolio of goalIndex.summaries) {
    for (const member of portfolio.members) {
      map.set(member.habitId, portfolio.goal.displayOrder)
    }
  }

  return map
}

function priorityWeight(priority: HabitExpectationPriority): number {
  switch (priority) {
    case 'high':
      return 0
    case 'medium':
      return 10
    case 'low':
      return 20
    case 'maintenance':
      return 30
  }
}

function presentRecommendationReason(input: {
  reason: FocusRecommendationReason
  groupName?: string
  equivalentLabel?: string
  alternativeFulfillmentLabel?: string
  summary: FocusRecommendation['navigable']['summary']
}): string {
  let categorical: string
  switch (input.reason) {
    case 'expected_today':
      categorical = 'Expected today — highest remaining value.'
      break
    case 'completion_group':
      categorical = input.groupName
        ? `${input.groupName} — complete any one today.`
        : 'Completion group — complete any one today.'
      break
    case 'equivalent_remaining':
      categorical = input.equivalentLabel
        ? `${input.equivalentLabel} — either counts today.`
        : 'Equivalent habit — either option counts today.'
      break
    case 'alternative_fulfillment':
      categorical = input.alternativeFulfillmentLabel
        ? `${input.alternativeFulfillmentLabel} — shared weekly target.`
        : 'Shared fulfillment cluster — progress counts together.'
      break
    case 'high_priority':
      categorical = 'High-priority expectation for today.'
      break
    case 'deliberate_practice':
      categorical = 'Deliberate practice habit for today.'
      break
    case 'maintenance':
      categorical = 'Maintenance habit to preserve your routine.'
      break
    case 'goal_support':
      categorical = 'Supports an active goal today.'
      break
  }

  return presentExpectationAwareFocusRecommendation({
    reason: input.reason,
    categoricalRecommendation: categorical,
    summary: input.summary,
  })
}

function resolveFocusReason(input: {
  expectedToday: boolean
  directlyCompleted: boolean
  openCompletionGroup: boolean
  equivalenceClusterSize: number
  alternativeFulfillmentClusterSize: number
  expectationPriority: HabitExpectationPriority
  deliberatePractice: boolean
}): FocusRecommendationReason {
  if (input.expectedToday && !input.directlyCompleted) {
    return 'expected_today'
  }
  if (input.openCompletionGroup) {
    return 'completion_group'
  }
  if (input.alternativeFulfillmentClusterSize > 1) {
    return 'alternative_fulfillment'
  }
  if (input.equivalenceClusterSize > 1) {
    return 'equivalent_remaining'
  }
  if (input.expectationPriority === 'high') {
    return 'high_priority'
  }
  if (input.deliberatePractice) {
    return 'deliberate_practice'
  }
  if (input.expectationPriority === 'maintenance') {
    return 'maintenance'
  }
  return 'goal_support'
}

function computePriorityScore(input: {
  expectedToday: boolean
  directlyCompleted: boolean
  openCompletionGroup: boolean
  expectationPriority: HabitExpectationPriority
  deliberatePractice: boolean
  goalDisplayOrder: number
}): number {
  let score = 0

  if (input.expectedToday && !input.directlyCompleted) {
    score += 0
  } else if (input.openCompletionGroup) {
    score += 20
  } else {
    score += 100
  }

  score += priorityWeight(input.expectationPriority)

  if (input.deliberatePractice) {
    score += 5
  }

  score += input.goalDisplayOrder * 0.01

  return score
}

function buildEquivalenceLabel(
  clusterHabitIds: string[],
  habitNameById: Map<string, string>,
  canonicalHabitId: string
): string {
  const names = clusterHabitIds
    .map((habitId) => habitNameById.get(habitId))
    .filter((name): name is string => Boolean(name))
    .sort((left, right) => left.localeCompare(right))

  if (names.length <= 1) {
    return habitNameById.get(canonicalHabitId) ?? 'Equivalent habit'
  }

  return names.join(' / ')
}

/**
 * Habit Day completion for Focus Remaining / Completed Today (C7 Stage 3B).
 * Consumes Habit Day Requirement Evaluation — does not recompute satisfaction.
 */
function isDirectlyCompletedToday(
  navigable: DashboardNavigableSummary,
  referenceDate: string,
  habit?: Pick<HabitRow, 'archetype_config' | 'name'>
): boolean {
  const expectation = habit
    ? resolveHabitExpectation(habit.archetype_config, habit.name)
    : undefined

  return hasHabitDayRequirementsComplete(navigable.summary, referenceDate, {
    expectation,
    archetypeConfig: habit?.archetype_config,
  })
}

/**
 * Focus presentation only: weekly/custom habits have empty Habit Day inventory
 * (`not_applicable`). When meaningful work already landed today, clear Remaining
 * without claiming Habit Day RE complete.
 */
function clearsRemainingFocusViaTodayActivity(
  navigable: DashboardNavigableSummary,
  referenceDate: string,
  habit?: Pick<HabitRow, 'archetype_config' | 'name'>
): boolean {
  if (!hasDashboardLoggedToday(navigable.summary, referenceDate)) {
    return false
  }

  const expectation = habit
    ? resolveHabitExpectation(habit.archetype_config, habit.name)
    : undefined

  const evaluation = resolveHabitDayRequirementEvaluation(navigable.summary, referenceDate, {
    expectation,
    archetypeConfig: habit?.archetype_config,
  })

  return evaluation.aggregateStatus === 'not_applicable'
}

/** Focus routing: Habit Day RE complete, or weekly activity-today presentation clear. */
function isFocusObligationCompleteToday(
  navigable: DashboardNavigableSummary,
  referenceDate: string,
  habit?: Pick<HabitRow, 'archetype_config' | 'name'>
): boolean {
  return (
    isDirectlyCompletedToday(navigable, referenceDate, habit) ||
    clearsRemainingFocusViaTodayActivity(navigable, referenceDate, habit)
  )
}

/**
 * Outcome Logging Dashboard contract: Remaining Focus only for unanswered habits.
 * Explicit Not Today (stored as `completionOutcome: 'no'`) has already provided
 * today's evidence — do not keep asking. Applies to every archetype that reuses
 * the Outcome Logging model.
 * Does not affect Habit Day completion, Completed Today, or Progress (Yes-only).
 */
function isOutcomeLoggingAnsweredWithoutSuccess(summary: HabitPlatformSummary): boolean {
  return summary.checkoffDayOutcome === 'no'
}

function resolveFocusObligationStatus(input: {
  members: readonly FocusCandidate[]
  referenceDate: string
  groupSatisfiedToday?: boolean
}): { include: boolean; isCompleted: boolean } {
  if (input.groupSatisfiedToday) {
    return { include: true, isCompleted: true }
  }

  const clusterSatisfied = input.members.some(
    (member) => member.navigable.summary.alternativeFulfillment?.satisfied
  )
  if (clusterSatisfied) {
    return { include: true, isCompleted: true }
  }

  const isCompleted = input.members.some((member) =>
    isFocusObligationCompleteToday(member.navigable, input.referenceDate, member.habit)
  )

  if (isCompleted) {
    return { include: true, isCompleted: true }
  }

  const hasActionablePath = input.members.some(
    (member) => !isHabitExpectationImpossible(member.navigable.summary)
  )

  if (!hasActionablePath) {
    return { include: false, isCompleted: false }
  }

  return { include: true, isCompleted: false }
}

function buildFocusCandidates(input: FocusEngineInput): FocusCandidate[] {
  const lookup = habitLookup(input.habits)
  const equivalenceByHabit = buildEquivalenceClusters(input.relationships)
  const alternativeFulfillmentByHabit = buildAlternativeFulfillmentClusters(input.relationships)
  const { groupByHabitId } = collectCompletionGroups(input.goalIndex)
  const goalDisplayOrderByHabit = buildGoalDisplayOrderMap(input.goalIndex)
  const habitNameById = new Map(input.habits.map((habit) => [habit.id, habit.name]))

  const candidates: FocusCandidate[] = []

  for (const navigable of input.navigableSummaries) {
    const habit = lookup.get(navigable.summary.habitId)
    if (!habit) {
      continue
    }

    if (input.capacity && isHabitExpectationPausedByCapacity(habit.id, input.capacity)) {
      continue
    }

    const expectedToday = isHabitExpectedOnDashboardToday(
      habit,
      input.referenceDate,
      input.timezone,
      input.capacity
    )

    if (!expectedToday) {
      continue
    }

    const directlyCompleted = isDirectlyCompletedToday(navigable, input.referenceDate, habit)
    const completionGroup = groupByHabitId.get(habit.id) ?? null
    const openCompletionGroup = completionGroup !== null && !completionGroup.satisfiedToday
    const equivalenceClusterKey = equivalenceByHabit.get(habit.id) ?? habit.id
    const alternativeMemberIds = listAlternativeFulfillmentClusterMembers(habit.id, input.relationships)
    const alternativeFulfillmentClusterKey =
      alternativeMemberIds.length > 1
        ? (alternativeFulfillmentByHabit.get(habit.id) ?? habit.id)
        : null
    const expectation = resolveHabitExpectation(habit.archetype_config, habit.name)
    const goalDisplayOrder = goalDisplayOrderByHabit.get(habit.id) ?? 999

    const priorityScore = computePriorityScore({
      expectedToday,
      directlyCompleted,
      openCompletionGroup,
      expectationPriority: expectation.priority,
      deliberatePractice: expectation.deliberatePractice,
      goalDisplayOrder,
    })

    const clusterMemberIds = input.habits
      .map((row) => row.id)
      .filter((habitId) => (equivalenceByHabit.get(habitId) ?? habitId) === equivalenceClusterKey)

    const reason = resolveFocusReason({
      expectedToday,
      directlyCompleted,
      openCompletionGroup,
      equivalenceClusterSize: clusterMemberIds.length > 1 ? clusterMemberIds.length : 1,
      alternativeFulfillmentClusterSize: alternativeMemberIds.length,
      expectationPriority: expectation.priority,
      deliberatePractice: expectation.deliberatePractice,
    })

    candidates.push({
      habitId: habit.id,
      navigable,
      habit,
      priorityScore,
      reason,
      recommendation: presentRecommendationReason({
        reason,
        groupName: completionGroup?.name,
        equivalentLabel:
          clusterMemberIds.length > 1
            ? buildEquivalenceLabel(clusterMemberIds, habitNameById, habit.id)
            : undefined,
        alternativeFulfillmentLabel:
          alternativeMemberIds.length > 1
            ? buildAlternativeFulfillmentClusterLabel(
                alternativeMemberIds.map((memberId) => habitNameById.get(memberId) ?? memberId)
              )
            : undefined,
        summary: navigable.summary,
      }),
      goalDisplayOrder,
      completionGroupId: completionGroup?.id ?? null,
      equivalenceClusterKey: clusterMemberIds.length > 1 ? equivalenceClusterKey : null,
      alternativeFulfillmentClusterKey,
    })
  }

  return candidates.sort(compareCandidates)
}

function isRedundantRemainingCandidate(
  candidate: FocusCandidate,
  candidates: readonly FocusCandidate[],
  referenceDate: string,
  groupByHabitId: Map<string, GoalCompletionGroupPresentation>,
  equivalenceByHabit: Map<string, string>
): boolean {
  const completionGroup = groupByHabitId.get(candidate.habitId)
  if (completionGroup?.satisfiedToday) {
    if (completionGroup.satisfiedByHabitId !== candidate.habitId) {
      return true
    }
    return isFocusObligationCompleteToday(candidate.navigable, referenceDate, candidate.habit)
  }

  if (completionGroup && !completionGroup.satisfiedToday) {
    const groupMemberIds = completionGroup.members.map((member) => member.habitId)
    const groupCandidates = candidates.filter((item) => groupMemberIds.includes(item.habitId))
    const representative = [...groupCandidates].sort(compareCandidates)[0]
    if (representative && representative.habitId !== candidate.habitId) {
      return true
    }
  }

  if (candidate.alternativeFulfillmentClusterKey) {
    const altPresentation = candidate.navigable.summary.alternativeFulfillment
    // AF contract: suppress from Remaining only when the shared cluster is
    // satisfied (or a sibling already completed Habit Day today). Unsatisfied
    // clusters keep all members so the user can choose which habit to log.
    if (altPresentation?.satisfied) {
      return true
    }

    const clusterMemberIds = candidates
      .filter(
        (item) =>
          item.alternativeFulfillmentClusterKey === candidate.alternativeFulfillmentClusterKey
      )
      .map((item) => item.habitId)

    const clusterCompletedId = clusterMemberIds.find((habitId) => {
      const match = candidates.find((item) => item.habitId === habitId)
      return match
        ? isFocusObligationCompleteToday(match.navigable, referenceDate, match.habit)
        : false
    })

    if (clusterCompletedId) {
      return clusterCompletedId !== candidate.habitId
    }

    return false
  }

  if (candidate.equivalenceClusterKey) {
    const clusterMemberIds = candidates
      .filter(
        (item) =>
          (equivalenceByHabit.get(item.habitId) ?? item.habitId) === candidate.equivalenceClusterKey
      )
      .map((item) => item.habitId)

    const clusterCompletedId = clusterMemberIds.find((habitId) => {
      const match = candidates.find((item) => item.habitId === habitId)
      return match
        ? isFocusObligationCompleteToday(match.navigable, referenceDate, match.habit)
        : false
    })

    // Equivalent: suppress siblings only after one completes Habit Day today.
    // When neither has logged, keep both so each independent expectation remains visible.
    if (clusterCompletedId) {
      return clusterCompletedId !== candidate.habitId
    }
  }

  return false
}

function buildAlternativeFulfillmentFocusDetail(
  summary: FocusCandidate['navigable']['summary']
): AlternativeFulfillmentFocusDetail | undefined {
  const presentation = summary.alternativeFulfillment
  if (!presentation) {
    return undefined
  }

  return {
    clusterLabel: presentation.clusterLabel,
    clusterProgress: presentation.clusterProgress,
    targetCount: presentation.targetCount,
    contributors: presentation.contributors.map((contributor) => ({
      habitId: contributor.habitId,
      habitName: contributor.habitName,
      count: contributor.individualProgress,
    })),
  }
}

function toFocusRecommendation(candidate: FocusCandidate): FocusRecommendation {
  const alternativeFulfillment = buildAlternativeFulfillmentFocusDetail(candidate.navigable.summary)

  return {
    habitId: candidate.habitId,
    navigable: candidate.navigable,
    priority: candidate.priorityScore,
    reason: candidate.reason,
    recommendation: candidate.recommendation,
    alternativeFulfillment,
  }
}

function buildCompletedTodayRecommendations(
  candidates: readonly FocusCandidate[],
  referenceDate: string,
  groupByHabitId: Map<string, GoalCompletionGroupPresentation>
): FocusRecommendation[] {
  const completed: FocusRecommendation[] = []
  const seen = new Set<string>()
  const seenAlternativeClusters = new Set<string>()

  for (const candidate of candidates) {
    const alternativeFulfillment = candidate.navigable.summary.alternativeFulfillment
    if (alternativeFulfillment?.satisfied) {
      if (!alternativeFulfillment.isRepresentative) {
        continue
      }
      if (seenAlternativeClusters.has(alternativeFulfillment.clusterId)) {
        continue
      }
      seenAlternativeClusters.add(alternativeFulfillment.clusterId)
      seen.add(candidate.habitId)
      completed.push(toFocusRecommendation(candidate))
      continue
    }

    const obligationComplete = isFocusObligationCompleteToday(
      candidate.navigable,
      referenceDate,
      candidate.habit
    )
    const completionGroup = groupByHabitId.get(candidate.habitId)

    const satisfiedViaGroup =
      completionGroup?.satisfiedToday &&
      completionGroup.satisfiedByHabitId === candidate.habitId

    if (!obligationComplete && !satisfiedViaGroup) {
      continue
    }

    if (seen.has(candidate.habitId)) {
      continue
    }

    seen.add(candidate.habitId)
    completed.push(toFocusRecommendation(candidate))
  }

  return completed.sort((left, right) =>
    left.navigable.summary.habitName.localeCompare(right.navigable.summary.habitName)
  )
}

function buildNeedsPlanningRecommendations(
  candidates: readonly FocusCandidate[],
  completedIds: ReadonlySet<string>,
  referenceDate: string
): FocusPlanningRecommendation[] {
  const planning: FocusPlanningRecommendation[] = []
  const seen = new Set<string>()

  for (const candidate of candidates) {
    if (completedIds.has(candidate.habitId)) {
      continue
    }

    if (isDirectlyCompletedToday(candidate.navigable, referenceDate, candidate.habit)) {
      continue
    }

    if (!isHabitExpectationImpossible(candidate.navigable.summary)) {
      continue
    }

    if (seen.has(candidate.habitId)) {
      continue
    }

    seen.add(candidate.habitId)
    const expectation = resolveHabitExpectation(candidate.habit.archetype_config, candidate.habit.name)

    planning.push({
      habitId: candidate.habitId,
      navigable: candidate.navigable,
      periodLabel: resolveFocusPlanningPeriodLabel(candidate.navigable.summary, expectation),
      headline: resolveFocusPlanningHeadline(candidate.navigable.summary, expectation),
      guidance: resolveFocusPlanningGuidance(candidate.navigable.summary, expectation),
    })
  }

  return planning.sort((left, right) =>
    left.navigable.summary.habitName.localeCompare(right.navigable.summary.habitName)
  )
}

function computeActionableFocusProgress(
  candidates: readonly FocusCandidate[],
  referenceDate: string,
  groupByHabitId: Map<string, GoalCompletionGroupPresentation>,
  equivalenceByHabit: Map<string, string>
): TodaysFocusProgressSummary {
  const obligations: Array<{ isCompleted: boolean }> = []
  const assignedHabitIds = new Set<string>()

  const seenGroupIds = new Set<string>()
  for (const candidate of candidates) {
    const group = groupByHabitId.get(candidate.habitId)
    if (!group || seenGroupIds.has(group.id)) {
      continue
    }

    const memberIds = group.members
      .map((member) => member.habitId)
      .filter((habitId) => candidates.some((item) => item.habitId === habitId))

    if (memberIds.length === 0) {
      continue
    }

    seenGroupIds.add(group.id)
    memberIds.forEach((habitId) => assignedHabitIds.add(habitId))

    const groupCandidates = candidates.filter((item) => memberIds.includes(item.habitId))
    const obligation = resolveFocusObligationStatus({
      members: groupCandidates,
      referenceDate,
      groupSatisfiedToday: group.satisfiedToday,
    })

    if (!obligation.include) {
      continue
    }

    obligations.push({ isCompleted: obligation.isCompleted })
  }

  const seenAlternativeClusterKeys = new Set<string>()
  const seenEquivalenceClusterKeys = new Set<string>()
  for (const candidate of candidates) {
    if (assignedHabitIds.has(candidate.habitId)) {
      continue
    }

    if (candidate.alternativeFulfillmentClusterKey) {
      if (seenAlternativeClusterKeys.has(candidate.alternativeFulfillmentClusterKey)) {
        continue
      }
      seenAlternativeClusterKeys.add(candidate.alternativeFulfillmentClusterKey)

      const clusterMembers = candidates.filter(
        (item) =>
          item.alternativeFulfillmentClusterKey === candidate.alternativeFulfillmentClusterKey
      )
      clusterMembers.forEach((item) => assignedHabitIds.add(item.habitId))

      const obligation = resolveFocusObligationStatus({
        members: clusterMembers,
        referenceDate,
      })

      if (!obligation.include) {
        continue
      }

      obligations.push({ isCompleted: obligation.isCompleted })
      continue
    }

    const clusterKey = equivalenceByHabit.get(candidate.habitId) ?? candidate.habitId
    const clusterMembers = candidates.filter((item) => {
      if (assignedHabitIds.has(item.habitId)) {
        return false
      }
      return (equivalenceByHabit.get(item.habitId) ?? item.habitId) === clusterKey
    })

    if (clusterMembers.length === 0) {
      continue
    }

    if (clusterMembers.length > 1) {
      if (seenEquivalenceClusterKeys.has(clusterKey)) {
        continue
      }
      seenEquivalenceClusterKeys.add(clusterKey)
    }

    clusterMembers.forEach((item) => assignedHabitIds.add(item.habitId))

    const obligation = resolveFocusObligationStatus({
      members: clusterMembers,
      referenceDate,
    })

    if (!obligation.include) {
      continue
    }

    obligations.push({ isCompleted: obligation.isCompleted })
  }

  const total = obligations.length
  const completed = obligations.filter((obligation) => obligation.isCompleted).length

  return {
    completed,
    total,
    percent: total === 0 ? 0 : Math.round((completed / total) * 100),
  }
}

/**
 * Deterministic Focus Engine v2 — ranks remaining high-value work for today.
 * Presentation only; does not modify health, consistency, coaching, or analytics.
 */
export function composeTodaysFocus(input: FocusEngineInput): TodaysFocusPresentation {
  const candidates = buildFocusCandidates(input)
  const { groupByHabitId } = collectCompletionGroups(input.goalIndex)
  const equivalenceByHabit = buildEquivalenceClusters(input.relationships)

  const completedToday = buildCompletedTodayRecommendations(
    candidates,
    input.referenceDate,
    groupByHabitId
  )

  const completedIds = new Set(completedToday.map((item) => item.habitId))

  const remainingCandidates = candidates.filter((candidate) => {
    if (completedIds.has(candidate.habitId)) {
      return false
    }
    if (
      isFocusObligationCompleteToday(candidate.navigable, input.referenceDate, candidate.habit)
    ) {
      return false
    }
    if (isOutcomeLoggingAnsweredWithoutSuccess(candidate.navigable.summary)) {
      return false
    }
    if (isHabitExpectationImpossible(candidate.navigable.summary)) {
      return false
    }
    return !isRedundantRemainingCandidate(
      candidate,
      candidates,
      input.referenceDate,
      groupByHabitId,
      equivalenceByHabit
    )
  })

  const sortedRemaining = remainingCandidates
    .sort(compareCandidates)
    .map(toFocusRecommendation)

  let remaining = sortedRemaining.slice(0, TODAYS_FOCUS_MAX)

  if (remaining.length < TODAYS_FOCUS_MIN) {
    remaining = sortedRemaining.slice(0, TODAYS_FOCUS_MIN)
  }

  const remainingOverflow = sortedRemaining.slice(remaining.length)

  const needsPlanningNextPeriod = buildNeedsPlanningRecommendations(
    candidates,
    completedIds,
    input.referenceDate
  )

  const progress = computeActionableFocusProgress(
    candidates,
    input.referenceDate,
    groupByHabitId,
    equivalenceByHabit
  )

  return {
    completedToday,
    remaining,
    remainingOverflow,
    needsPlanningNextPeriod,
    needsPlanningSectionLabel: resolveFocusPlanningSectionLabel(
      needsPlanningNextPeriod.map((item) => item.periodLabel)
    ),
    progress,
  }
}

/** Backward-compatible helper returning remaining navigable summaries only. */
export function selectTodaysFocusNavigableSummaries(input: FocusEngineInput): DashboardNavigableSummary[] {
  return composeTodaysFocus(input).remaining.map((item) => item.navigable)
}

export type FocusInclusionTraceStep = {
  step: string
  passed: boolean
  reason: string
}

export type FocusInclusionTrace = {
  habitId: string
  inCandidatePool: boolean
  expectedToday: boolean
  directlyCompleted: boolean
  focusScore: number | null
  focusReason: FocusRecommendationReason | null
  inRemainingFocus: boolean
  inCompletedToday: boolean
  inNeedsPlanning: boolean
  reasonIncluded: string | null
  reasonExcluded: string | null
  filterSteps: FocusInclusionTraceStep[]
}

/** Development diagnostics — traces why a habit is included or excluded from Remaining Focus. */
export function traceFocusInclusionForHabit(
  input: FocusEngineInput,
  habitId: string
): FocusInclusionTrace {
  const lookup = habitLookup(input.habits)
  const habit = lookup.get(habitId)
  const navigable = input.navigableSummaries.find((item) => item.summary.habitId === habitId)
  const filterSteps: FocusInclusionTraceStep[] = []

  if (!habit || !navigable) {
    return {
      habitId,
      inCandidatePool: false,
      expectedToday: false,
      directlyCompleted: false,
      focusScore: null,
      focusReason: null,
      inRemainingFocus: false,
      inCompletedToday: false,
      inNeedsPlanning: false,
      reasonIncluded: null,
      reasonExcluded: 'Habit missing from navigable summaries or habit list.',
      filterSteps: [
        {
          step: 'navigable_summary',
          passed: false,
          reason: 'Habit not present in dashboard navigable summaries.',
        },
      ],
    }
  }

  const candidates = buildFocusCandidates(input)
  const candidate = candidates.find((item) => item.habitId === habitId)
  const { groupByHabitId } = collectCompletionGroups(input.goalIndex)
  const equivalenceByHabit = buildEquivalenceClusters(input.relationships)

  const expectedToday = isHabitExpectedOnDashboardToday(
    habit,
    input.referenceDate,
    input.timezone,
    input.capacity
  )

  if (input.capacity && isHabitExpectationPausedByCapacity(habit.id, input.capacity)) {
    filterSteps.push({
      step: 'capacity_pause',
      passed: false,
      reason: 'Expectation paused by active capacity event.',
    })
  }

  if (!expectedToday) {
    filterSteps.push({
      step: 'expected_today',
      passed: false,
      reason: 'Not expected on dashboard today (cadence / capacity).',
    })
  } else {
    filterSteps.push({
      step: 'expected_today',
      passed: true,
      reason: 'Expected on dashboard today.',
    })
  }

  const directlyCompleted = isDirectlyCompletedToday(navigable, input.referenceDate, habit)
  filterSteps.push({
    step: 'direct_completion',
    passed: directlyCompleted,
    reason: directlyCompleted
      ? 'Expectation satisfied for current habit day.'
      : 'Expectation not yet satisfied.',
  })

  const inCandidatePool = candidate != null
  if (!inCandidatePool) {
    filterSteps.push({
      step: 'candidate_pool',
      passed: false,
      reason: expectedToday
        ? 'Filtered before candidate pool (capacity or not expected today).'
        : 'Not added to focus candidate pool.',
    })
  } else {
    filterSteps.push({
      step: 'candidate_pool',
      passed: true,
      reason: 'Included in focus candidate pool.',
    })
  }

  const presentation = composeTodaysFocus(input)
  const inCompletedToday = presentation.completedToday.some((item) => item.habitId === habitId)
  const inRemainingFocus = presentation.remaining.some((item) => item.habitId === habitId)
  const inNeedsPlanning = presentation.needsPlanningNextPeriod.some(
    (item) => item.habitId === habitId
  )

  if (inCompletedToday) {
    filterSteps.push({
      step: 'completed_today',
      passed: true,
      reason: 'Routed to Completed Today.',
    })
  }

  if (inNeedsPlanning) {
    filterSteps.push({
      step: 'needs_planning',
      passed: true,
      reason: 'Routed to Needs Planning Next Period (impossible expectation).',
    })
  }

  let reasonExcluded: string | null = null
  let reasonIncluded: string | null = null

  if (inRemainingFocus && candidate) {
    reasonIncluded = candidate.recommendation
    filterSteps.push({
      step: 'remaining_focus',
      passed: true,
      reason: candidate.recommendation,
    })
  } else if (candidate && !inRemainingFocus) {
    const completedIds = new Set(presentation.completedToday.map((item) => item.habitId))

    if (completedIds.has(habitId)) {
      reasonExcluded = 'Already in Completed Today.'
      filterSteps.push({ step: 'remaining_focus', passed: false, reason: reasonExcluded })
    } else if (directlyCompleted) {
      reasonExcluded = 'Directly completed — excluded from Remaining Focus.'
      filterSteps.push({ step: 'remaining_focus', passed: false, reason: reasonExcluded })
    } else if (isOutcomeLoggingAnsweredWithoutSuccess(navigable.summary)) {
      reasonExcluded =
        "Outcome Logging answered No — today's evidence recorded; excluded from Remaining Focus."
      filterSteps.push({ step: 'remaining_focus', passed: false, reason: reasonExcluded })
    } else if (isHabitExpectationImpossible(navigable.summary)) {
      reasonExcluded = 'Expectation marked impossible — excluded from Remaining Focus.'
      filterSteps.push({ step: 'remaining_focus', passed: false, reason: reasonExcluded })
    } else if (
      isRedundantRemainingCandidate(
        candidate,
        candidates,
        input.referenceDate,
        groupByHabitId,
        equivalenceByHabit
      )
    ) {
      reasonExcluded = 'Redundant — equivalent or completion group already satisfied.'
      filterSteps.push({ step: 'remaining_focus', passed: false, reason: reasonExcluded })
    } else if (!inCandidatePool) {
      reasonExcluded = 'Not in candidate pool.'
      filterSteps.push({ step: 'remaining_focus', passed: false, reason: reasonExcluded })
    } else {
      reasonExcluded = 'Ranked below focus slot limit.'
      filterSteps.push({ step: 'remaining_focus', passed: false, reason: reasonExcluded })
    }
  } else if (!candidate) {
    reasonExcluded = expectedToday
      ? 'Not in focus candidate pool.'
      : 'Not expected on dashboard today.'
  }

  return {
    habitId,
    inCandidatePool,
    expectedToday,
    directlyCompleted,
    focusScore: candidate?.priorityScore ?? null,
    focusReason: candidate?.reason ?? null,
    inRemainingFocus,
    inCompletedToday,
    inNeedsPlanning,
    reasonIncluded,
    reasonExcluded,
    filterSteps,
  }
}
