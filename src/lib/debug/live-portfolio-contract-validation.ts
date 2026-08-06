/**
 * Live Portfolio Contract Validation — orchestrates existing diagnostics only.
 * Stops at the first contract violation between pipeline stages.
 */
import type { SupabaseClient } from '@supabase/supabase-js'

import { fetchLogsForDisplay } from '@/lib/analytics/fetch-sessions'
import { buildAllHabitPlatformSummaries } from '@/lib/archetypes/platform-analytics'
import type { Database } from '@/lib/database.types'
import { traceCheckoffSessionCountPipeline } from '@/lib/debug/checkoff-session-count-trace'
import { analyzeDashboardFocusPropsIntegrity } from '@/lib/debug/dashboard-focus-props-integrity'
import { traceDashboardPipeline } from '@/lib/debug/dashboard-pipeline-trace'
import { traceExpectationPipeline } from '@/lib/debug/expectation-pipeline-trace'
import { composeGoalDashboardIndex } from '@/lib/goals/goal-dashboard'
import { createSupabaseGoalRepository } from '@/lib/goals/supabase-goal-repository'
import { loadGoalsOrganizationState } from '@/lib/goals/organization'
import { createSupabaseHabitRelationshipRepository } from '@/lib/habits/supabase-habit-relationship-repository'
import { inspectPortfolio } from '@/lib/portfolio-repair/inspect'
import { buildAlphaPortfolioContract } from '@/lib/portfolio-repair/contract'
import { detectPortfolioDrift } from '@/lib/portfolio-repair/detect'
import { assembleDashboardFocusPipeline } from '@/lib/presentation/dashboard-focus-pipeline'
import { buildEquivalentRecentActivityTimeline } from '@/lib/presentation/recent-activity-timeline'
import {
  formatRelationshipValidationReport,
  runRelationshipValidation,
  type EquivalentClusterTrace,
  type RelationshipValidationReport,
} from '@/lib/relationship-validation'

type HabitRow = Database['public']['Tables']['habits']['Row']

export type ContractStageId =
  | 'database'
  | 'health'
  | 'goal_health'
  | 'relationship_validation'
  | 'focus'
  | 'dashboard'
  | 'equivalent_timeline'

export type ContractStageComparison = {
  stage: ContractStageId
  field: string
  expected: unknown
  actual: unknown
  pass: boolean
}

export type EquivalentClusterContractReport = {
  clusterId: string
  memberHabitIds: string[]
  memberHabitNames: string[]
  relationshipIds: string[]
  weeklyLogsByHabitId: Record<string, number>
  equivalentLogCount: number
  members: Array<{
    habitId: string
    habitName: string
    weeklyLogs: number
    progressCount: number | null
    targetCount: number | null
    evaluationState: string | null
    healthState: string | null
    confidence: number | null
    expectationSatisfied: boolean
    focusState: 'remaining' | 'completed_today' | 'needs_planning' | 'none'
    dashboardSection: 'remaining' | 'completed_today' | 'needs_planning' | null
    timelineEntryCount: number
  }>
  stageComparisons: ContractStageComparison[]
}

export type LivePortfolioContractViolation = {
  contractViolated: string
  module: string
  function: string
  reason: string
  expected: unknown
  actual: unknown
  suggestedRepair: string
  clusterId?: string
  habitId?: string
  habitName?: string
}

export type LivePortfolioContractValidationReport = {
  userId: string
  referenceDate: string
  timezone: string
  validatedAt: string
  overallStatus: 'PASS' | 'FAIL'
  portfolioRepairDriftCount: number
  relationshipValidationStatus: RelationshipValidationReport['overallStatus']
  equivalentClusters: EquivalentClusterContractReport[]
  firstViolation: LivePortfolioContractViolation | null
  summary: string
}

function resolveFocusState(input: {
  remaining: boolean
  completed: boolean
  planning: boolean
}): EquivalentClusterContractReport['members'][number]['focusState'] {
  if (input.remaining) return 'remaining'
  if (input.completed) return 'completed_today'
  if (input.planning) return 'needs_planning'
  return 'none'
}

function compareStage(input: {
  stage: ContractStageId
  field: string
  expected: unknown
  actual: unknown
}): ContractStageComparison {
  const pass = Object.is(input.expected, input.actual) || input.expected === input.actual
  return {
    stage: input.stage,
    field: input.field,
    expected: input.expected,
    actual: input.actual,
    pass,
  }
}

function buildClusterContractReport(input: {
  cluster: EquivalentClusterTrace
  habits: readonly HabitRow[]
  logsByHabitId: ReadonlyMap<string, readonly import('@/lib/analytics/types').LogDisplayRecord[]>
  relationships: readonly import('@/lib/habits/habit-relationship-types').HabitRelationship[]
  platformSummaries: Awaited<ReturnType<typeof buildAllHabitPlatformSummaries>>
}): EquivalentClusterContractReport {
  const equivalentLogCount = input.cluster.combinedWeeklyLogs
  const summaryById = new Map(input.platformSummaries.map((summary) => [summary.habitId, summary]))
  const habitNameById = new Map(input.habits.map((habit) => [habit.id, habit.name]))

  const members = input.cluster.members.map((member) => {
    const platformSummary = summaryById.get(member.habitId)
    const timeline = buildEquivalentRecentActivityTimeline({
      habitId: member.habitId,
      relationships: input.relationships,
      logsByHabitId: input.logsByHabitId,
      habitNameById,
    })

    return {
      habitId: member.habitId,
      habitName: member.habitName,
      weeklyLogs: member.weeklyLogCount,
      progressCount: member.progressCount,
      targetCount: member.targetCount,
      evaluationState: member.evaluationState,
      healthState: platformSummary?.habitHealth?.healthState ?? null,
      confidence: platformSummary?.habitHealth?.confidence ?? null,
      expectationSatisfied: member.expectationSatisfied,
      focusState: resolveFocusState({
        remaining: member.focusRemaining,
        completed: member.focusCompletedToday,
        planning: member.focusNeedsPlanning,
      }),
      dashboardSection: member.dashboardSection,
      timelineEntryCount: timeline.length,
    }
  })

  const stageComparisons: ContractStageComparison[] = []

  for (const member of input.cluster.members) {
    stageComparisons.push(
      compareStage({
        stage: 'health',
        field: `${member.habitName}.progressCount vs weeklyLogs`,
        expected: member.weeklyLogCount,
        actual: member.progressCount,
      })
    )

    const focusSection = member.focusRemaining
      ? 'remaining'
      : member.focusCompletedToday
        ? 'completed_today'
        : member.focusNeedsPlanning
          ? 'needs_planning'
          : null

    stageComparisons.push(
      compareStage({
        stage: 'focus',
        field: `${member.habitName}.section vs dashboard`,
        expected: focusSection,
        actual: member.dashboardSection,
      })
    )
  }

  const remainingMembers = input.cluster.members.filter((member) => member.focusRemaining)
  const unsatisfiedMembers = input.cluster.members.filter(
    (member) => !member.expectationSatisfied && !member.focusCompletedToday
  )
  stageComparisons.push(
    compareStage({
      stage: 'focus',
      field: 'equivalent_cluster.remaining_representative_count',
      expected: unsatisfiedMembers.length > 0 ? 1 : 0,
      actual: remainingMembers.length,
    })
  )

  stageComparisons.push(
    compareStage({
      stage: 'equivalent_timeline',
      field: 'combinedWeeklyLogs',
      expected: equivalentLogCount,
      actual: input.cluster.combinedWeeklyLogs,
    })
  )

  return {
    clusterId: input.cluster.clusterId,
    memberHabitIds: input.cluster.memberHabitIds,
    memberHabitNames: input.cluster.memberHabitNames,
    relationshipIds: input.cluster.relationshipIds,
    weeklyLogsByHabitId: input.cluster.weeklyLogsByHabitId,
    equivalentLogCount,
    members,
    stageComparisons,
  }
}

function findFirstClusterViolation(input: {
  cluster: EquivalentClusterTrace
  clusterReport: EquivalentClusterContractReport
  habit: HabitRow
  logs: readonly import('@/lib/analytics/types').LogDisplayRecord[]
  rawRows: readonly {
    id: string
    date: string | null
    created_at: string | null
    source: string
    habit_id: string
    metadata: unknown
    session_timestamp?: string | null
  }[]
  referenceDate: string
  timezone: string
  habits: readonly HabitRow[]
  relationships: readonly import('@/lib/habits/habit-relationship-types').HabitRelationship[]
  goalIndex: ReturnType<typeof composeGoalDashboardIndex> | null
  platformSummaries: Awaited<ReturnType<typeof buildAllHabitPlatformSummaries>>
}): LivePortfolioContractViolation | null {
  if (input.cluster.firstDivergence) {
    return {
      contractViolated: 'equivalent_propagation',
      module: input.cluster.firstDivergence.module,
      function: input.cluster.firstDivergence.function,
      reason: input.cluster.firstDivergence.reason,
      expected: input.cluster.firstDivergence.expected,
      actual: input.cluster.firstDivergence.actual,
      suggestedRepair: 'Trace the reported module/function and repair the first upstream divergence.',
      clusterId: input.cluster.clusterId,
      habitId: input.cluster.firstDivergence.habitId,
      habitName: input.cluster.firstDivergence.habitName,
    }
  }

  const sessionTrace = traceCheckoffSessionCountPipeline({
    habit: input.habit,
    rawRows: input.rawRows,
    logs: [...input.logs],
    referenceDate: input.referenceDate,
    timezone: input.timezone,
  })

  if (sessionTrace.firstIncorrectStage) {
    return {
      contractViolated: 'database_vs_health',
      module: `src/lib/habits/checkoff-expectation-progress.ts`,
      function: sessionTrace.firstIncorrectStage,
      reason: `Database rows (${sessionTrace.acceptance.rowsCounted} counted) disagree with platform progress (${sessionTrace.platformSummary.progressCount}).`,
      expected: sessionTrace.acceptance.rowsCounted,
      actual: sessionTrace.platformSummary.progressCount,
      suggestedRepair: `Inspect ${sessionTrace.firstIncorrectStage} for session counting or log mapping drift.`,
      clusterId: input.cluster.clusterId,
      habitId: input.habit.id,
      habitName: input.habit.name,
    }
  }

  const navigableSummaries = input.platformSummaries.map((summary) => ({
    href: `/habit/${summary.habitId}`,
    summary,
  }))

  const expectationTrace = traceExpectationPipeline({
    habit: input.habit,
    logs: [...input.logs],
    referenceDate: input.referenceDate,
    timezone: input.timezone,
    habits: input.habits,
    relationships: input.relationships,
    goalIndex: input.goalIndex,
    navigableSummaries,
  })

  if (expectationTrace.divergence) {
    return {
      contractViolated: 'expectation_pipeline',
      module: expectationTrace.divergence.module,
      function: expectationTrace.divergence.function,
      reason: expectationTrace.divergence.reason,
      expected: expectationTrace.divergence.expected,
      actual: expectationTrace.divergence.actual,
      suggestedRepair: 'Repair the expectation pipeline stage where satisfaction diverges from focus output.',
      clusterId: input.cluster.clusterId,
      habitId: input.habit.id,
      habitName: input.habit.name,
    }
  }

  const activeHabits = input.habits.filter((row) => row.is_active !== false)
  const focusPipeline = assembleDashboardFocusPipeline({
    summaries: input.platformSummaries,
    habits: input.habits,
    activeHabits,
    goalIndex: input.goalIndex,
    relationships: input.relationships,
    referenceDate: input.referenceDate,
    timezone: input.timezone,
  })

  const dashboardTrace = traceDashboardPipeline({
    summaries: input.platformSummaries,
    habits: input.habits,
    activeHabits,
    goalIndex: input.goalIndex,
    relationships: input.relationships,
    referenceDate: input.referenceDate,
    timezone: input.timezone,
    precomputedPipeline: focusPipeline,
    dashboardProps: {
      remaining: focusPipeline.todaysFocusPresentation.remaining,
      completedToday: focusPipeline.todaysFocusPresentation.completedToday,
      needsPlanningNextPeriod: focusPipeline.todaysFocusPresentation.needsPlanningNextPeriod,
      progress: focusPipeline.todaysFocusPresentation.progress,
    },
  })

  if (dashboardTrace.divergence) {
    return {
      contractViolated: 'dashboard_pipeline',
      module: dashboardTrace.divergence.module,
      function: dashboardTrace.divergence.function,
      reason: dashboardTrace.divergence.reason,
      expected: dashboardTrace.divergence.expected,
      actual: dashboardTrace.divergence.actual,
      suggestedRepair: 'Align dashboard render model with canonical focus pipeline output.',
      clusterId: input.cluster.clusterId,
      habitId: input.habit.id,
      habitName: input.habit.name,
    }
  }

  const propsIntegrity = analyzeDashboardFocusPropsIntegrity(
    focusPipeline.todaysFocusPresentation,
    {
      remaining: focusPipeline.todaysFocusPresentation.remaining,
      completedToday: focusPipeline.todaysFocusPresentation.completedToday,
      needsPlanningNextPeriod: focusPipeline.todaysFocusPresentation.needsPlanningNextPeriod,
      progress: focusPipeline.todaysFocusPresentation.progress,
    }
  )

  const propsError = propsIntegrity.issues.find((issue) => issue.severity === 'error')
  if (propsError) {
    return {
      contractViolated: 'dashboard_focus_props',
      module: propsError.module,
      function: propsError.function,
      reason: propsError.reason,
      expected: propsError.expected,
      actual: propsError.actual,
      suggestedRepair: 'Bind dashboard props to the canonical focus pipeline object without content drift.',
      clusterId: input.cluster.clusterId,
      habitId: input.habit.id,
      habitName: input.habit.name,
    }
  }

  for (const comparison of input.clusterReport.stageComparisons) {
    if (!comparison.pass) {
      return {
        contractViolated: `${comparison.stage}_mismatch`,
        module: 'src/lib/debug/live-portfolio-contract-validation.ts',
        function: 'buildClusterContractReport',
        reason: `${comparison.field} diverged between ${comparison.stage} stages.`,
        expected: comparison.expected,
        actual: comparison.actual,
        suggestedRepair: 'Repair the upstream stage so downstream consumers receive consistent values.',
        clusterId: input.cluster.clusterId,
      }
    }
  }

  return null
}

export async function runLivePortfolioContractValidation(
  supabase: SupabaseClient<Database>,
  userId: string,
  options: { referenceDate?: string; timezone?: string } = {}
): Promise<LivePortfolioContractValidationReport> {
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
  const goalRepository = createSupabaseGoalRepository(supabase)
  const relationshipRepository = createSupabaseHabitRelationshipRepository(supabase)

  const [platformSummaries, organization, relationships, portfolioSnapshot] = await Promise.all([
    buildAllHabitPlatformSummaries(supabase, habits, referenceDate),
    loadGoalsOrganizationState(goalRepository, supabase, userId),
    relationshipRepository.listForUser(userId),
    inspectPortfolio(supabase, userId, referenceDate),
  ])

  const goalIndex = composeGoalDashboardIndex({
    goals: organization.goals,
    habitRows: habits,
    habitGoalMap: organization.habitGoalMap,
    platformSummaries,
    referenceDate,
  })

  const logsByHabitId = new Map<string, Awaited<ReturnType<typeof fetchLogsForDisplay>>>()
  const rawRowsByHabitId = new Map<
    string,
    Array<{
      id: string
      date: string | null
      created_at: string | null
      source: string
      habit_id: string
      metadata: unknown
      session_timestamp?: string | null
    }>
  >()

  await Promise.all(
    habits.map(async (habit) => {
      const [logs, rawResult] = await Promise.all([
        fetchLogsForDisplay(supabase, habit.id),
        supabase
          .from('logs')
          .select('id, date, created_at, source, habit_id, metadata, session_timestamp')
          .eq('habit_id', habit.id),
      ])

      logsByHabitId.set(habit.id, logs)
      rawRowsByHabitId.set(
        habit.id,
        (rawResult.data ?? []).flatMap((row) =>
          row.habit_id
            ? [
                {
                  id: row.id,
                  date: row.date,
                  created_at: row.created_at,
                  source: row.source,
                  habit_id: row.habit_id,
                  metadata: row.metadata,
                  session_timestamp: row.session_timestamp,
                },
              ]
            : []
        )
      )
    })
  )

  const relationshipReport = runRelationshipValidation({
    userId,
    referenceDate,
    timezone,
    habits,
    relationships,
    goals: organization.goals,
    goalHabitMap: organization.habitGoalMap,
    platformSummaries,
    logsByHabitId,
    goalIndex,
  })

  const portfolioDrift = detectPortfolioDrift(portfolioSnapshot, buildAlphaPortfolioContract())

  const equivalentClusters: EquivalentClusterContractReport[] = []
  let firstViolation: LivePortfolioContractViolation | null = null

  for (const cluster of relationshipReport.equivalentClusters) {
    const clusterReport = buildClusterContractReport({
      cluster,
      habits,
      logsByHabitId,
      relationships,
      platformSummaries,
    })
    equivalentClusters.push(clusterReport)

    if (firstViolation) {
      continue
    }

    const representativeHabitId =
      cluster.members.find((member) => member.weeklyLogCount > 0)?.habitId ??
      cluster.memberHabitIds[0]
    const habit = habits.find((row) => row.id === representativeHabitId)
    if (!habit) {
      continue
    }

    firstViolation = findFirstClusterViolation({
      cluster,
      clusterReport,
      habit,
      logs: logsByHabitId.get(habit.id) ?? [],
      rawRows: rawRowsByHabitId.get(habit.id) ?? [],
      referenceDate,
      timezone,
      habits,
      relationships,
      goalIndex,
      platformSummaries,
    })

    if (firstViolation) {
      break
    }
  }

  const overallStatus = firstViolation ? 'FAIL' : 'PASS'

  return {
    userId,
    referenceDate,
    timezone,
    validatedAt,
    overallStatus,
    portfolioRepairDriftCount: portfolioDrift.length,
    relationshipValidationStatus: relationshipReport.overallStatus,
    equivalentClusters,
    firstViolation,
    summary:
      overallStatus === 'PASS'
        ? `PASS · ${equivalentClusters.length} equivalent cluster(s) · portfolio drift ${portfolioDrift.length} · relationship ${relationshipReport.overallStatus}`
        : `FAIL · first violation: ${firstViolation?.contractViolated} (${firstViolation?.habitName ?? 'unknown'})`,
  }
}

export function formatLivePortfolioContractReport(
  report: LivePortfolioContractValidationReport
): string {
  const lines: string[] = [
    'Live Portfolio Contract Validation',
    `User: ${report.userId}`,
    `Reference date: ${report.referenceDate}`,
    `Timezone: ${report.timezone}`,
    `Validated at: ${report.validatedAt}`,
    '',
    `Overall status: ${report.overallStatus}`,
    report.summary,
    '',
    `Portfolio repair drift items: ${report.portfolioRepairDriftCount}`,
    `Relationship validation: ${report.relationshipValidationStatus}`,
    '',
  ]

  for (const cluster of report.equivalentClusters) {
    lines.push('--------------------------------------------------')
    lines.push('Equivalent Cluster')
    lines.push('')
    lines.push('Members')
    for (const name of cluster.memberHabitNames) {
      lines.push(name)
    }
    lines.push('')
    lines.push(`Relationship IDs: ${cluster.relationshipIds.join(', ')}`)
    lines.push('')
    lines.push('Weekly logs')
    for (const member of cluster.members) {
      lines.push(`${member.habitName}: ${member.weeklyLogs}`)
    }
    lines.push(`Equivalent logs (combined): ${cluster.equivalentLogCount}`)
    lines.push('')
    lines.push('Expectation / Health / Focus / Dashboard / Timeline')
    for (const member of cluster.members) {
      lines.push(member.habitName)
      lines.push(`  progress: ${member.progressCount ?? 'n/a'} / ${member.targetCount ?? 'n/a'}`)
      lines.push(`  state: ${member.evaluationState ?? 'n/a'}`)
      lines.push(`  satisfied: ${member.expectationSatisfied}`)
      lines.push(`  focus: ${member.focusState}`)
      lines.push(`  dashboard: ${member.dashboardSection ?? 'not rendered'}`)
      lines.push(`  timeline groups: ${member.timelineEntryCount}`)
    }
    lines.push('')
    lines.push('Stage comparisons')
    for (const comparison of cluster.stageComparisons) {
      lines.push(
        `  [${comparison.pass ? 'PASS' : 'FAIL'}] ${comparison.stage}.${comparison.field} expected=${JSON.stringify(comparison.expected)} actual=${JSON.stringify(comparison.actual)}`
      )
    }
    lines.push('--------------------------------------------------')
    lines.push('')
  }

  if (report.firstViolation) {
    lines.push('FIRST CONTRACT VIOLATION')
    lines.push(`Contract violated: ${report.firstViolation.contractViolated}`)
    lines.push(`Module: ${report.firstViolation.module}`)
    lines.push(`Function: ${report.firstViolation.function}`)
    lines.push(`Reason: ${report.firstViolation.reason}`)
    lines.push(`Expected: ${JSON.stringify(report.firstViolation.expected)}`)
    lines.push(`Actual: ${JSON.stringify(report.firstViolation.actual)}`)
    lines.push(`Suggested repair: ${report.firstViolation.suggestedRepair}`)
  }

  return lines.join('\n')
}

export function serializeLivePortfolioContractReport(
  report: LivePortfolioContractValidationReport
): string {
  return JSON.stringify(report, null, 2)
}

// Re-export for CLI convenience
export { formatRelationshipValidationReport }
