/**
 * Alternative Fulfillment Runtime Adoption — traces DB → repository → health → focus → dashboard.
 * Stops at the FIRST layer where alternative_fulfillment exists upstream but not downstream.
 */
import type { SupabaseClient } from '@supabase/supabase-js'

import { fetchLogsForDisplay } from '@/lib/analytics/fetch-sessions'
import { buildAllHabitPlatformSummaries } from '@/lib/archetypes/platform-analytics'
import type { Database } from '@/lib/database.types'
import { composeGoalDashboardIndex } from '@/lib/goals/goal-dashboard'
import { createSupabaseGoalRepository } from '@/lib/goals/supabase-goal-repository'
import { loadGoalsOrganizationState } from '@/lib/goals/organization'
import {
  listAlternativeFulfillmentClusters,
  resolveAlternativeFulfillmentProgress,
} from '@/lib/habits/alternative-fulfillment'
import { enrichPlatformSummariesWithAlternativeFulfillment } from '@/lib/habits/apply-alternative-fulfillment-to-summaries'
import { createSupabaseHabitRelationshipRepository } from '@/lib/habits/supabase-habit-relationship-repository'
import type { HabitRelationship } from '@/lib/habits/habit-relationship-types'
import { assembleDashboardFocusPipeline } from '@/lib/presentation/dashboard-focus-pipeline'

type HabitRow = Database['public']['Tables']['habits']['Row']

export type AlternativeFulfillmentRuntimeStage =
  | 'database'
  | 'repository'
  | 'health'
  | 'focus'
  | 'dashboard'

export type AlternativeFulfillmentRuntimeViolation = {
  stage: AlternativeFulfillmentRuntimeStage
  module: string
  function: string
  expected: unknown
  actual: unknown
  reason: string
  suggestedRepair: string
}

export type AlternativeFulfillmentClusterRuntimeTrace = {
  clusterId: string
  memberHabitIds: string[]
  memberHabitNames: string[]
  relationshipIds: string[]
  databaseRelationshipTypes: string[]
  repositoryRelationshipTypes: string[]
  clusterProgress: number | null
  targetProgress: number | null
  satisfied: boolean | null
  contributors: Array<{ habitId: string; habitName: string; individualProgress: number }>
  healthMembersWithPresentation: string[]
  focusRemainingHabitIds: string[]
  focusCompletedHabitIds: string[]
  dashboardRemainingHabitIds: string[]
  dashboardCompletedHabitIds: string[]
}

export type AlternativeFulfillmentRuntimeAdoptionReport = {
  userId: string
  referenceDate: string
  timezone: string
  validatedAt: string
  overallStatus: 'PASS' | 'FAIL'
  learningCluster: AlternativeFulfillmentClusterRuntimeTrace | null
  firstViolation: AlternativeFulfillmentRuntimeViolation | null
  summary: string
}

const PODCASTS_NAME = 'Podcasts'
const READING_NAME = 'Reading / Audiobooks'

function normalizeName(name: string): string {
  return name.trim().toLowerCase()
}

function isLearningInputCluster(memberNames: readonly string[]): boolean {
  const normalized = new Set(memberNames.map(normalizeName))
  return normalized.has(normalizeName(PODCASTS_NAME)) && normalized.has(normalizeName(READING_NAME))
}

function findLearningClusterHabits(habits: readonly HabitRow[]): HabitRow[] {
  const podcasts = habits.find((habit) => normalizeName(habit.name) === normalizeName(PODCASTS_NAME))
  const reading = habits.find((habit) => normalizeName(habit.name) === normalizeName(READING_NAME))
  if (!podcasts || !reading) {
    return []
  }
  return [podcasts, reading]
}

function relationshipTypesForCluster(
  relationships: readonly HabitRelationship[],
  memberHabitIds: readonly string[]
): string[] {
  const memberSet = new Set(memberHabitIds)
  return [
    ...new Set(
      relationships
        .filter(
          (relationship) =>
            memberSet.has(relationship.sourceHabitId) && memberSet.has(relationship.targetHabitId)
        )
        .map((relationship) => relationship.relationshipType)
    ),
  ].sort()
}

export async function runAlternativeFulfillmentRuntimeAdoption(
  supabase: SupabaseClient<Database>,
  userId: string,
  options: { referenceDate?: string; timezone?: string } = {}
): Promise<AlternativeFulfillmentRuntimeAdoptionReport> {
  const referenceDate = options.referenceDate ?? new Date().toISOString().slice(0, 10)
  const timezone = options.timezone ?? 'America/Denver'
  const validatedAt = new Date().toISOString()

  const { data: habitRows, error: habitError } = await supabase
    .from('habits')
    .select('*')
    .eq('user_id', userId)
    .order('name')

  if (habitError) {
    throw new Error(`Failed to load habits: ${habitError.message}`)
  }

  const habits = habitRows ?? []
  const learningHabits = findLearningClusterHabits(habits)

  if (learningHabits.length < 2) {
    return {
      userId,
      referenceDate,
      timezone,
      validatedAt,
      overallStatus: 'FAIL',
      learningCluster: null,
      firstViolation: {
        stage: 'database',
        module: 'public.habits',
        function: 'runAlternativeFulfillmentRuntimeAdoption',
        expected: [PODCASTS_NAME, READING_NAME],
        actual: habits.map((habit) => habit.name),
        reason: 'Podcasts / Reading cluster habits are missing from the portfolio.',
        suggestedRepair: 'Restore Podcasts and Reading / Audiobooks habits in the alpha portfolio.',
      },
      summary: 'FAIL · Podcasts / Reading cluster habits not found',
    }
  }

  const memberIds = learningHabits.map((habit) => habit.id)

  const { data: databaseRows, error: databaseError } = await supabase
    .from('habit_relationships')
    .select('id, relationship_type, source_habit_id, target_habit_id')
    .eq('user_id', userId)
    .or(
      memberIds
        .flatMap((id) => [`source_habit_id.eq.${id}`, `target_habit_id.eq.${id}`])
        .join(',')
    )

  if (databaseError) {
    throw new Error(`Failed to load database relationships: ${databaseError.message}`)
  }

  const clusterDatabaseRows = (databaseRows ?? []).filter(
    (row) => memberIds.includes(row.source_habit_id) && memberIds.includes(row.target_habit_id)
  )
  const databaseRelationshipTypes = [
    ...new Set(clusterDatabaseRows.map((row) => row.relationship_type)),
  ].sort()
  const databaseAltCount = clusterDatabaseRows.filter(
    (row) => row.relationship_type === 'alternative_fulfillment'
  ).length

  if (!databaseRelationshipTypes.includes('alternative_fulfillment')) {
    return {
      userId,
      referenceDate,
      timezone,
      validatedAt,
      overallStatus: 'FAIL',
      learningCluster: {
        clusterId: 'unresolved',
        memberHabitIds: memberIds,
        memberHabitNames: learningHabits.map((habit) => habit.name),
        relationshipIds: clusterDatabaseRows.map((row) => row.id),
        databaseRelationshipTypes,
        repositoryRelationshipTypes: [],
        clusterProgress: null,
        targetProgress: null,
        satisfied: null,
        contributors: [],
        healthMembersWithPresentation: [],
        focusRemainingHabitIds: [],
        focusCompletedHabitIds: [],
        dashboardRemainingHabitIds: [],
        dashboardCompletedHabitIds: [],
      },
      firstViolation: {
        stage: 'database',
        module: 'public.habit_relationships',
        function: 'runAlternativeFulfillmentRuntimeAdoption',
        expected: ['equivalent', 'alternative_fulfillment'],
        actual: databaseRelationshipTypes,
        reason: 'Live database is missing alternative_fulfillment rows for Podcasts / Reading.',
        suggestedRepair:
          'Apply migration 20260713100000_alternative_fulfillment_relationships.sql and seed mutual alternative_fulfillment edges via portfolio repair.',
      },
      summary: 'FAIL · database missing alternative_fulfillment',
    }
  }

  const relationshipRepository = createSupabaseHabitRelationshipRepository(supabase)
  const repositoryRelationships = await relationshipRepository.listForUser(userId)
  const repositoryClusterRelationships = repositoryRelationships.filter(
    (relationship) =>
      memberIds.includes(relationship.sourceHabitId) &&
      memberIds.includes(relationship.targetHabitId)
  )
  const repositoryRelationshipTypes = relationshipTypesForCluster(
    repositoryClusterRelationships,
    memberIds
  )
  const repositoryAltCount = repositoryClusterRelationships.filter(
    (relationship) => relationship.relationshipType === 'alternative_fulfillment'
  ).length

  if (repositoryAltCount !== databaseAltCount) {
    return {
      userId,
      referenceDate,
      timezone,
      validatedAt,
      overallStatus: 'FAIL',
      learningCluster: null,
      firstViolation: {
        stage: 'repository',
        module: 'src/lib/habits/supabase-habit-relationship-repository.ts',
        function: 'listForUser',
        expected: databaseAltCount,
        actual: repositoryAltCount,
        reason: 'Repository loaded a different alternative_fulfillment count than the database.',
        suggestedRepair:
          'Inspect mapHabitRelationshipRowToDomain and listForUser filtering; ensure alternative_fulfillment rows are not dropped.',
      },
      summary: 'FAIL · repository dropped alternative_fulfillment rows',
    }
  }

  if (!repositoryRelationshipTypes.includes('alternative_fulfillment')) {
    return {
      userId,
      referenceDate,
      timezone,
      validatedAt,
      overallStatus: 'FAIL',
      learningCluster: null,
      firstViolation: {
        stage: 'repository',
        module: 'src/lib/habits/habit-relationship-persistence.ts',
        function: 'mapHabitRelationshipRowToDomain',
        expected: 'alternative_fulfillment',
        actual: repositoryRelationshipTypes,
        reason: 'alternative_fulfillment exists in database but not in repository memory.',
        suggestedRepair:
          'Extend isHabitRelationshipType and domain mapping so alternative_fulfillment survives repository load.',
      },
      summary: 'FAIL · repository missing alternative_fulfillment',
    }
  }

  const goalRepository = createSupabaseGoalRepository(supabase)
  const [platformSummaries, organization] = await Promise.all([
    buildAllHabitPlatformSummaries(supabase, habits, referenceDate),
    loadGoalsOrganizationState(goalRepository, supabase, userId),
  ])

  const logsByHabitId = new Map<string, Awaited<ReturnType<typeof fetchLogsForDisplay>>>()
  await Promise.all(
    habits.map(async (habit) => {
      logsByHabitId.set(habit.id, await fetchLogsForDisplay(supabase, habit.id))
    })
  )

  const clusters = listAlternativeFulfillmentClusters(repositoryRelationships)
  const learningCluster = clusters.find((cluster) =>
    isLearningInputCluster(
      cluster.memberHabitIds.map((habitId) => habits.find((habit) => habit.id === habitId)?.name ?? habitId)
    )
  )

  const clusterProgress = learningCluster
    ? resolveAlternativeFulfillmentProgress({
        clusterId: learningCluster.clusterId,
        memberHabits: learningCluster.memberHabitIds
          .map((habitId) => habits.find((habit) => habit.id === habitId))
          .filter((habit): habit is HabitRow => Boolean(habit)),
        logsByHabitId,
        summariesByHabitId: new Map(platformSummaries.map((summary) => [summary.habitId, summary])),
        referenceDate,
      })
    : null

  if (!learningCluster || !clusterProgress) {
    return {
      userId,
      referenceDate,
      timezone,
      validatedAt,
      overallStatus: 'FAIL',
      learningCluster: null,
      firstViolation: {
        stage: 'health',
        module: 'src/lib/habits/alternative-fulfillment.ts',
        function: 'listAlternativeFulfillmentClusters',
        expected: 'Podcasts / Reading alternative fulfillment cluster',
        actual: clusters.map((cluster) => cluster.memberHabitIds),
        reason: 'Repository relationships loaded but no alternative fulfillment cluster was resolved.',
        suggestedRepair:
          'Verify alternative_fulfillment edges connect Podcasts and Reading / Audiobooks in both directions.',
      },
      summary: 'FAIL · health cluster unresolved',
    }
  }

  const enrichedSummaries = enrichPlatformSummariesWithAlternativeFulfillment({
    summaries: platformSummaries,
    habits,
    relationships: repositoryRelationships,
    logsByHabitId,
    referenceDate,
  })

  const healthMembersWithPresentation = enrichedSummaries
    .filter((summary) => summary.alternativeFulfillment)
    .map((summary) => summary.habitId)

  if (healthMembersWithPresentation.length < learningCluster.memberHabitIds.length) {
    return {
      userId,
      referenceDate,
      timezone,
      validatedAt,
      overallStatus: 'FAIL',
      learningCluster: null,
      firstViolation: {
        stage: 'health',
        module: 'src/lib/habits/apply-alternative-fulfillment-to-summaries.ts',
        function: 'enrichPlatformSummariesWithAlternativeFulfillment',
        expected: learningCluster.memberHabitIds,
        actual: healthMembersWithPresentation,
        reason: 'Alternative fulfillment cluster resolved but enrichment did not reach all members.',
        suggestedRepair:
          'Ensure Dashboard and Goals use buildCanonicalEnrichedPlatformSummaries (Capacity → Habit Day → AF) before Focus / Goal composition.',
      },
      summary: 'FAIL · health enrichment incomplete',
    }
  }

  const goalIndex = composeGoalDashboardIndex({
    goals: organization.goals,
    habitRows: habits,
    habitGoalMap: organization.habitGoalMap,
    platformSummaries: enrichedSummaries,
    referenceDate,
  })

  const focusPipeline = assembleDashboardFocusPipeline({
    summaries: enrichedSummaries,
    habits,
    activeHabits: habits.filter((habit) => habit.is_active !== false),
    goalIndex,
    relationships: repositoryRelationships,
    referenceDate,
    timezone,
  })

  const focusRemainingHabitIds = focusPipeline.todaysFocusPresentation.remaining.map(
    (item) => item.habitId
  )
  const focusCompletedHabitIds = focusPipeline.todaysFocusPresentation.completedToday.map(
    (item) => item.habitId
  )

  const clusterSatisfied = enrichedSummaries.every(
    (summary) =>
      !learningCluster.memberHabitIds.includes(summary.habitId) ||
      summary.alternativeFulfillment?.satisfied === true
  )

  if (
    clusterSatisfied &&
    learningCluster.memberHabitIds.some((habitId) => focusRemainingHabitIds.includes(habitId))
  ) {
    return {
      userId,
      referenceDate,
      timezone,
      validatedAt,
      overallStatus: 'FAIL',
      learningCluster: null,
      firstViolation: {
        stage: 'focus',
        module: 'src/lib/focus/focus-engine.ts',
        function: 'composeTodaysFocus',
        expected: learningCluster.memberHabitIds.filter(
          (habitId) => !focusRemainingHabitIds.includes(habitId)
        ),
        actual: focusRemainingHabitIds.filter((habitId) =>
          learningCluster.memberHabitIds.includes(habitId)
        ),
        reason: 'Satisfied alternative fulfillment cluster still has members in Remaining Focus.',
        suggestedRepair:
          'Pass enriched summaries into composeTodaysFocus and ensure satisfied clusters are excluded.',
      },
      summary: 'FAIL · focus still lists satisfied cluster members',
    }
  }

  const trace: AlternativeFulfillmentClusterRuntimeTrace = {
    clusterId: learningCluster.clusterId,
    memberHabitIds: learningCluster.memberHabitIds,
    memberHabitNames: learningCluster.memberHabitIds.map(
      (habitId) => habits.find((habit) => habit.id === habitId)?.name ?? habitId
    ),
    relationshipIds: learningCluster.relationshipIds,
    databaseRelationshipTypes,
    repositoryRelationshipTypes,
    clusterProgress: clusterProgress.clusterProgress,
    targetProgress: clusterProgress.targetProgress,
    satisfied: clusterProgress.satisfied,
    contributors: clusterProgress.contributors,
    healthMembersWithPresentation,
    focusRemainingHabitIds,
    focusCompletedHabitIds,
    dashboardRemainingHabitIds: focusRemainingHabitIds,
    dashboardCompletedHabitIds: focusCompletedHabitIds,
  }

  if (
    clusterSatisfied &&
    focusCompletedHabitIds.filter((habitId) => learningCluster.memberHabitIds.includes(habitId))
      .length !== 1
  ) {
    return {
      userId,
      referenceDate,
      timezone,
      validatedAt,
      overallStatus: 'FAIL',
      learningCluster: trace,
      firstViolation: {
        stage: 'dashboard',
        module: 'src/lib/focus/focus-engine.ts',
        function: 'buildCompletedTodayRecommendations',
        expected: 1,
        actual: focusCompletedHabitIds.filter((habitId) =>
          learningCluster.memberHabitIds.includes(habitId)
        ).length,
        reason: 'Completed Today should show exactly one representative card for a satisfied cluster.',
        suggestedRepair:
          'Ensure buildCompletedTodayRecommendations keeps only the representative when alternativeFulfillment.satisfied is true.',
      },
      summary: 'FAIL · dashboard completed card count wrong',
    }
  }

  return {
    userId,
    referenceDate,
    timezone,
    validatedAt,
    overallStatus: 'PASS',
    learningCluster: trace,
    firstViolation: null,
    summary: `PASS · cluster ${trace.clusterProgress}/${trace.targetProgress} · repository alt edges ${repositoryAltCount}`,
  }
}

export function formatAlternativeFulfillmentRuntimeAdoptionReport(
  report: AlternativeFulfillmentRuntimeAdoptionReport
): string {
  const lines = [
    'Alternative Fulfillment Runtime Adoption',
    `User: ${report.userId}`,
    `Reference date: ${report.referenceDate}`,
    `Timezone: ${report.timezone}`,
    `Validated at: ${report.validatedAt}`,
    '',
    `Overall status: ${report.overallStatus}`,
    report.summary,
    '',
  ]

  if (report.learningCluster) {
    const cluster = report.learningCluster
    lines.push('Podcasts / Reading cluster')
    lines.push(`  cluster id: ${cluster.clusterId}`)
    lines.push(`  relationship ids: ${cluster.relationshipIds.join(', ')}`)
    lines.push(`  database types: ${cluster.databaseRelationshipTypes.join(', ')}`)
    lines.push(`  repository types: ${cluster.repositoryRelationshipTypes.join(', ')}`)
    lines.push(`  cluster progress: ${cluster.clusterProgress} / ${cluster.targetProgress}`)
    lines.push(`  satisfied: ${cluster.satisfied}`)
    lines.push('  contributors:')
    for (const contributor of cluster.contributors) {
      lines.push(`    ${contributor.habitName}: ${contributor.individualProgress}`)
    }
    lines.push(`  health members with presentation: ${cluster.healthMembersWithPresentation.join(', ')}`)
    lines.push(`  focus remaining: ${cluster.focusRemainingHabitIds.join(', ') || 'none'}`)
    lines.push(`  focus completed: ${cluster.focusCompletedHabitIds.join(', ') || 'none'}`)
    lines.push(
      `  dashboard remaining: ${cluster.dashboardRemainingHabitIds.join(', ') || 'none'}`
    )
    lines.push(
      `  dashboard completed: ${cluster.dashboardCompletedHabitIds.join(', ') || 'none'}`
    )
    lines.push('')
  }

  if (report.firstViolation) {
    lines.push('FIRST CONTRACT VIOLATION')
    lines.push(`Stage: ${report.firstViolation.stage}`)
    lines.push(`Module: ${report.firstViolation.module}`)
    lines.push(`Function: ${report.firstViolation.function}`)
    lines.push(`Expected: ${JSON.stringify(report.firstViolation.expected)}`)
    lines.push(`Actual: ${JSON.stringify(report.firstViolation.actual)}`)
    lines.push(`Reason: ${report.firstViolation.reason}`)
    lines.push(`Suggested repair: ${report.firstViolation.suggestedRepair}`)
  }

  return lines.join('\n')
}
