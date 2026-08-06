import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import type { HabitHealthResult } from '@/lib/health/types'

import type { GoalHabitMemberSummary } from './goal-dashboard'
import {
  isGoalMemberAttentionCategory,
  isGoalMemberDormantCategory,
  isGoalMemberHealthyCategory,
  resolveGoalMemberEvidence,
  type GoalHealthEvidenceContext,
} from './goal-health-expectation-evidence'

/** Documented Goal Health presentation states — not a Tier 1 engine. */
export const GOAL_HEALTH_STATUSES = [
  'excellent',
  'strong',
  'stable',
  'needs_attention',
] as const

export type GoalHealthOverallStatus = (typeof GOAL_HEALTH_STATUSES)[number]

export type GoalHealthContributor = {
  habitId: string
  habitName: string
  habitHealth: HabitHealthResult
}

export type GoalHealthEvidence = {
  label: string
  value: string
  source: string
}

/**
 * Goal Health composition contract — derived from Habit Health + Goal Member Classification.
 * @see docs/architecture/goal-architecture.md § Goal Health
 */
export type GoalHealthSummary = {
  goalId: string
  referenceDate: string
  overallStatus: GoalHealthOverallStatus
  memberHabits: Array<{
    habitId: string
    habitHealth: HabitHealthResult
  }>
  evidence: GoalHealthEvidence[]
  contributingHabits: GoalHealthContributor[]
  strongestHabits: GoalHealthContributor[]
  weakestHabits: GoalHealthContributor[]
  healthyCount: number
  attentionCount: number
  dormantCount: number
  confidence: number
  generatedAt: string
}

function readCompletionRate7d(summary: HabitPlatformSummary): number | null {
  const value = summary.habitHealth.evidence.inputsSummary.completionRate7d
  return typeof value === 'number' ? value : null
}

function hasCriticalRisk(summary: HabitPlatformSummary): boolean {
  return summary.habitHealth.riskIndicators.some((indicator) => indicator.severity === 'critical')
}

function hasStrongConsistencySignal(summary: HabitPlatformSummary): boolean {
  const completionRate7d = readCompletionRate7d(summary)
  return completionRate7d !== null && completionRate7d >= 0.5
}

function deriveOverallStatus(input: {
  healthyCount: number
  attentionCount: number
  evaluatedCount: number
  evaluatedSummaries: HabitPlatformSummary[]
}): GoalHealthOverallStatus {
  if (input.attentionCount > 0) {
    return 'needs_attention'
  }

  if (input.evaluatedCount === 0) {
    return 'stable'
  }

  const allHealthy = input.healthyCount === input.evaluatedCount
  const allStrongConsistency = input.evaluatedSummaries.every(hasStrongConsistencySignal)
  const majorityHealthy = input.healthyCount > input.evaluatedCount / 2

  if (allHealthy && allStrongConsistency) {
    return 'excellent'
  }

  if (majorityHealthy && !input.evaluatedSummaries.some(hasCriticalRisk)) {
    return 'strong'
  }

  return 'stable'
}

function buildContributor(member: GoalHabitMemberSummary): GoalHealthContributor | null {
  if (!member.platformSummary) {
    return null
  }

  return {
    habitId: member.habitId,
    habitName: member.habitName,
    habitHealth: member.platformSummary.habitHealth,
  }
}

function rankContributors(input: {
  contributors: GoalHealthContributor[]
  members: GoalHabitMemberSummary[]
  context: GoalHealthEvidenceContext
}): {
  strongest: GoalHealthContributor[]
  weakest: GoalHealthContributor[]
} {
  const memberById = new Map(input.members.map((member) => [member.habitId, member]))

  const healthyContributors = input.contributors.filter((contributor) => {
    const member = memberById.get(contributor.habitId)
    if (!member) {
      return false
    }
    const category = resolveGoalMemberEvidence(member, input.context).category
    return isGoalMemberHealthyCategory(category)
  })

  const attentionContributors = input.contributors.filter((contributor) => {
    const member = memberById.get(contributor.habitId)
    if (!member) {
      return false
    }
    return isGoalMemberAttentionCategory(resolveGoalMemberEvidence(member, input.context).category)
  })

  const strongest = [...healthyContributors].sort(
    (left, right) => right.habitHealth.healthScore - left.habitHealth.healthScore
  )

  const weakest = [...attentionContributors].sort(
    (left, right) => left.habitHealth.healthScore - right.habitHealth.healthScore
  )

  return {
    strongest: strongest.slice(0, 2),
    weakest: weakest.slice(0, 2),
  }
}

function buildEvidence(input: {
  overallStatus: GoalHealthOverallStatus
  healthyCount: number
  attentionCount: number
  dormantCount: number
  evaluatedCount: number
}): GoalHealthEvidence[] {
  return [
    {
      label: 'Overall status',
      value: input.overallStatus,
      source: 'goal-health composition',
    },
    {
      label: 'Healthy habits',
      value: String(input.healthyCount),
      source: 'Goal Member Classification',
    },
    {
      label: 'Habits needing attention',
      value: String(input.attentionCount),
      source: 'Goal Member Classification',
    },
    {
      label: 'Dormant habits',
      value: String(input.dormantCount),
      source: 'Goal Member Classification (dormant | retired)',
    },
    {
      label: 'Evaluated habits',
      value: String(input.evaluatedCount),
      source: 'goal membership',
    },
  ]
}

/**
 * Composes Goal Health from existing habit platform summaries.
 * Counts and ranking consume {@link resolveGoalMemberEvidence} only —
 * the single Goal Member Classification authority.
 */
export function composeGoalHealthSummary(
  goalId: string,
  members: GoalHabitMemberSummary[],
  generatedAt: string,
  context: GoalHealthEvidenceContext = {}
): GoalHealthSummary {
  let healthyCount = 0
  let attentionCount = 0
  let dormantCount = 0

  const evaluatedSummaries: HabitPlatformSummary[] = []
  const contributingHabits: GoalHealthContributor[] = []
  const memberHabits: GoalHealthSummary['memberHabits'] = []

  for (const member of members) {
    const contributor = buildContributor(member)
    if (!contributor) {
      continue
    }

    memberHabits.push({
      habitId: contributor.habitId,
      habitHealth: contributor.habitHealth,
    })

    const evidenceCategory = resolveGoalMemberEvidence(member, context).category

    if (isGoalMemberDormantCategory(evidenceCategory)) {
      dormantCount += 1
      continue
    }

    evaluatedSummaries.push(member.platformSummary!)
    contributingHabits.push(contributor)

    if (evidenceCategory === 'building_history') {
      continue
    }

    if (isGoalMemberHealthyCategory(evidenceCategory)) {
      healthyCount += 1
    } else if (isGoalMemberAttentionCategory(evidenceCategory)) {
      attentionCount += 1
    }
  }

  const referenceDate =
    memberHabits[0]?.habitHealth.referenceDate ?? generatedAt.slice(0, 10)

  const overallStatus = deriveOverallStatus({
    healthyCount,
    attentionCount,
    evaluatedCount: evaluatedSummaries.length,
    evaluatedSummaries,
  })

  const { strongest, weakest } = rankContributors({
    contributors: contributingHabits,
    members,
    context,
  })
  const confidence =
    contributingHabits.length === 0
      ? 0
      : contributingHabits.reduce((sum, item) => sum + item.habitHealth.confidence, 0) /
        contributingHabits.length

  return {
    goalId,
    referenceDate,
    overallStatus,
    memberHabits,
    evidence: buildEvidence({
      overallStatus,
      healthyCount,
      attentionCount,
      dormantCount,
      evaluatedCount: evaluatedSummaries.length,
    }),
    contributingHabits,
    strongestHabits: strongest,
    weakestHabits: weakest,
    healthyCount,
    attentionCount,
    dormantCount,
    confidence,
    generatedAt,
  }
}

export function presentGoalHealthStatusLabel(status: GoalHealthOverallStatus): string {
  switch (status) {
    case 'excellent':
      return 'Excellent'
    case 'strong':
      return 'On Track'
    case 'stable':
      return 'Steady'
    case 'needs_attention':
      return 'Needs Attention'
  }
}

export function goalHealthStatusColor(status: GoalHealthOverallStatus): string {
  switch (status) {
    case 'excellent':
      return '#16a34a'
    case 'strong':
      return '#2563eb'
    case 'stable':
      return '#d97706'
    case 'needs_attention':
      return '#dc2626'
  }
}
