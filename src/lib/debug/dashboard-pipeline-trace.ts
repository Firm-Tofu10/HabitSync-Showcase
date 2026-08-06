import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import type { CapacityContext } from '@/lib/capacity'
import type { Database } from '@/lib/database.types'
import type { GoalDashboardIndex } from '@/lib/goals/goal-dashboard'
import type { HabitRelationship } from '@/lib/habits/habit-relationship-types'
import type { TodaysFocusPresentation } from '@/lib/focus'
import { traceFocusInclusionForHabit } from '@/lib/focus/focus-engine'
import {
  assembleDashboardFocusPipeline,
  type DashboardFocusPipelineInput,
  type DashboardFocusPipelineResult,
} from '@/lib/presentation/dashboard-focus-pipeline'
import {
  buildDashboardTodaysFocusRenderModel,
  hashDashboardSummaryIdentity,
  analyzeDashboardFocusPropsIntegrity,
  type DashboardTodaysFocusRenderItem,
} from '@/lib/presentation/dashboard-todays-focus-render'
import { resolveHabitExpectation } from '@/lib/habits/habit-expectation-defaults'
import { hasHabitDayRequirementsComplete } from '@/lib/presentation/habit-day-requirement-presentation'
import { logDashboardPipelineTrace } from '@/lib/debug/dashboard-pipeline-diagnostics'

type HabitRow = Database['public']['Tables']['habits']['Row']

export type DashboardPipelineStageId =
  | 'global_dashboard_view'
  | 'dashboard_data_assembly'
  | 'goal_summaries'
  | 'platform_summaries'
  | 'compose_todays_focus'
  | 'dashboard_props'
  | 'dashboard_todays_focus_section'
  | 'remaining_focus_cards'
  | 'react_render'

export type DashboardPipelineStageSnapshot = {
  stage: DashboardPipelineStageId
  module: string
  function: string
  whyNewObject?: string
  values: Record<string, unknown>
}

export type DashboardPipelineItemTrace = {
  habitId: string
  habitName: string
  section: DashboardTodaysFocusRenderItem['section'] | null
  objectIdentityHash: string
  summarySameRefAsNavigable: boolean
  summarySameRefAsGoalMember: boolean
  expectationSatisfied: boolean
  evaluationState: string | null
  progressCount: number | null
  targetCount: number | null
  includedReason: string | null
  excludedReason: string | null
  focusScore: number | null
  pipelineStage: string
  sourceModule: string
}

export type DashboardPipelineDivergence = {
  stage: DashboardPipelineStageId
  field: string
  expected: unknown
  actual: unknown
  module: string
  function: string
  reason: string
  candidatePoolHabitIds?: string[]
  remainingHabitIds?: string[]
  completedHabitIds?: string[]
  planningHabitIds?: string[]
  summaryIds?: string[]
  summaryIdentityHashes?: string[]
}

export type DashboardPipelineTraceReport = {
  referenceDate: string
  stages: DashboardPipelineStageSnapshot[]
  remainingFocusItems: DashboardPipelineItemTrace[]
  candidatePoolHabitIds: string[]
  divergence: DashboardPipelineDivergence | null
  summaryPipelinePaths: string[]
}

export type DashboardPipelineTraceInput = DashboardFocusPipelineInput & {
  precomputedPipeline?: DashboardFocusPipelineResult
  dashboardProps?: {
    remaining: TodaysFocusPresentation['remaining']
    completedToday: TodaysFocusPresentation['completedToday']
    needsPlanningNextPeriod?: TodaysFocusPresentation['needsPlanningNextPeriod']
    progress: TodaysFocusPresentation['progress']
  }
}

function findGoalMemberSummary(
  goalIndex: GoalDashboardIndex | null,
  habitId: string
): HabitPlatformSummary | null {
  if (!goalIndex) {
    return null
  }

  for (const portfolio of goalIndex.summaries) {
    const member = portfolio.members.find((item) => item.habitId === habitId)
    if (member?.platformSummary) {
      return member.platformSummary
    }
  }

  const unassigned = goalIndex.unassignedMembers.find((item) => item.habitId === habitId)
  return unassigned?.platformSummary ?? null
}

function buildItemTrace(input: {
  item: DashboardTodaysFocusRenderItem
  navigableSummary: HabitPlatformSummary | null
  goalMemberSummary: HabitPlatformSummary | null
  focusTrace: ReturnType<typeof traceFocusInclusionForHabit>
}): DashboardPipelineItemTrace {
  return {
    habitId: input.item.habitId,
    habitName: input.item.habitName,
    section: input.item.section,
    objectIdentityHash: input.item.objectIdentityHash,
    summarySameRefAsNavigable:
      input.navigableSummary != null &&
      input.item.summaryObjectRef === input.navigableSummary,
    summarySameRefAsGoalMember:
      input.goalMemberSummary != null &&
      input.item.summaryObjectRef === input.goalMemberSummary,
    expectationSatisfied: input.item.expectationSatisfied,
    evaluationState: input.item.evaluationState,
    progressCount: input.item.progressCount,
    targetCount: input.item.targetCount,
    includedReason: input.item.includedReason ?? input.focusTrace.reasonIncluded,
    excludedReason: input.focusTrace.reasonExcluded,
    focusScore: input.item.focusScore,
    pipelineStage: 'remaining_focus_cards',
    sourceModule: input.item.sourceModule,
  }
}

function detectCompletedInRemainingDivergence(input: {
  remainingItems: DashboardTodaysFocusRenderItem[]
  referenceDate: string
  habitById: Map<string, HabitRow>
}): DashboardPipelineDivergence | null {
  for (const item of input.remainingItems) {
    if (!item.summaryObjectRef) {
      continue
    }

    const habit = input.habitById.get(item.habitId)
    const expectation = habit
      ? resolveHabitExpectation(habit.archetype_config, habit.name)
      : undefined

    // Habit Day completion (C7 Stage 3B RE) — not Expectation period satisfaction.
    // Expectation-satisfied daily habits can still be unanswered today and belong in Remaining.
    if (
      hasHabitDayRequirementsComplete(item.summaryObjectRef, input.referenceDate, {
        expectation,
        archetypeConfig: habit?.archetype_config,
      })
    ) {
      return {
        stage: 'compose_todays_focus',
        field: 'remaining',
        expected: `exclude ${item.habitId}`,
        actual: `include ${item.habitId}`,
        module: 'src/lib/focus/focus-engine.ts',
        function: 'composeTodaysFocus',
        reason:
          'Focus Engine returned a Habit Day–completed habit in Remaining — dashboard can only render what composeTodaysFocus returns.',
        remainingHabitIds: input.remainingItems.map((entry) => entry.habitId),
        completedHabitIds: [],
        planningHabitIds: [],
        summaryIds: input.remainingItems.map((entry) => entry.habitId),
        summaryIdentityHashes: input.remainingItems.map((entry) => entry.objectIdentityHash),
      }
    }
  }

  return null
}

/** Document all summary construction entry points (Step 3 inventory). */
export const DASHBOARD_SUMMARY_PIPELINE_PATHS = [
  'buildAllHabitPlatformSummaries → buildHabitPlatformSummary → buildCustomCheckoffPlatformSummaryAsync',
  'buildCustomCheckoffPlatformSummary (sync, tests + trace helpers)',
  'buildLearningPlatformSummary (learning archetype only)',
  'composeGoalDashboardIndex (embeds platformSummary refs on goal members)',
  'assembleDashboardFocusPipeline (dashboard today filter → navigableSummaries)',
  'composeTodaysFocus (Focus Engine — sole authority for Remaining/Completed/Planning sections)',
] as const

/** Development-only trace of GlobalDashboardView → Focus → render pipeline. */
export function traceDashboardPipeline(
  input: DashboardPipelineTraceInput
): DashboardPipelineTraceReport {
  const stages: DashboardPipelineStageSnapshot[] = []
  let divergence: DashboardPipelineDivergence | null = null

  stages.push({
    stage: 'global_dashboard_view',
    module: 'src/components/dashboard/GlobalDashboardView.tsx',
    function: 'GlobalDashboardView',
    values: {
      summaryCount: input.summaries.length,
      activeHabitCount: input.activeHabits.length,
      referenceDate: input.referenceDate,
      timezone: input.timezone,
      hasGoalIndex: input.goalIndex != null,
      relationshipCount: input.relationships.length,
      hasCapacity: input.capacity != null,
    },
  })

  const pipeline = input.precomputedPipeline ?? assembleDashboardFocusPipeline(input)

  stages.push({
    stage: 'platform_summaries',
    module: 'src/lib/presentation/dashboard-focus-pipeline.ts',
    function: 'assembleDashboardFocusPipeline',
    values: {
      incomingSummaryCount: input.summaries.length,
      todaySummaryCount: pipeline.todaySummaries.length,
      todayHabitIds: pipeline.todaySummaries.map((summary) => summary.habitId),
      summaryIdentityHashes: pipeline.todaySummaries.map(hashDashboardSummaryIdentity),
    },
  })

  stages.push({
    stage: 'goal_summaries',
    module: 'src/lib/goals/goal-dashboard.ts',
    function: 'composeGoalDashboardIndex',
    values: {
      goalCount: input.goalIndex?.summaries.length ?? 0,
      memberSummaryRefMatches: pipeline.navigableSummaries.map(({ summary }) => {
        const goalSummary = findGoalMemberSummary(input.goalIndex, summary.habitId)
        return {
          habitId: summary.habitId,
          sameRefAsGoalMember: goalSummary != null && goalSummary === summary,
          goalMemberHash: goalSummary ? hashDashboardSummaryIdentity(goalSummary) : null,
          navigableHash: hashDashboardSummaryIdentity(summary),
        }
      }),
    },
  })

  const focusInput = {
    navigableSummaries: pipeline.navigableSummaries,
    goalIndex: input.goalIndex,
    habits: input.activeHabits,
    relationships: input.relationships,
    referenceDate: input.referenceDate,
    timezone: input.timezone,
    capacity: input.capacity,
  }

  const candidatePoolHabitIds = pipeline.navigableSummaries
    .map(({ summary }) => summary.habitId)
    .filter((habitId) => traceFocusInclusionForHabit(focusInput, habitId).inCandidatePool)

  stages.push({
    stage: 'compose_todays_focus',
    module: 'src/lib/focus/focus-engine.ts',
    function: 'composeTodaysFocus',
    values: {
      candidatePoolHabitIds,
      remainingHabitIds: pipeline.todaysFocusPresentation.remaining.map((item) => item.habitId),
      completedTodayHabitIds: pipeline.todaysFocusPresentation.completedToday.map(
        (item) => item.habitId
      ),
      needsPlanningHabitIds: pipeline.todaysFocusPresentation.needsPlanningNextPeriod.map(
        (item) => item.habitId
      ),
      progress: pipeline.todaysFocusPresentation.progress,
    },
  })

  const habitConfigById = new Map(
    input.activeHabits.map((habit) => [habit.id, habit.archetype_config])
  )
  const renderModel = buildDashboardTodaysFocusRenderModel(
    pipeline.todaysFocusPresentation,
    input.referenceDate,
    habitConfigById
  )

  stages.push({
    stage: 'dashboard_todays_focus_section',
    module: 'src/lib/presentation/dashboard-todays-focus-render.ts',
    function: 'buildDashboardTodaysFocusRenderModel',
    whyNewObject: 'Render model wraps Focus output with display metadata only — no habit filtering.',
    values: {
      remainingHabitIds: renderModel.remaining.map((item) => item.habitId),
      completedTodayHabitIds: renderModel.completedToday.map((item) => item.habitId),
      needsPlanningHabitIds: renderModel.needsPlanning.map((item) => item.habitId),
    },
  })

  if (input.dashboardProps) {
    const boundPresentation: TodaysFocusPresentation = {
      remaining: input.dashboardProps.remaining,
      remainingOverflow: pipeline.todaysFocusPresentation.remainingOverflow,
      completedToday: input.dashboardProps.completedToday,
      needsPlanningNextPeriod: input.dashboardProps.needsPlanningNextPeriod ?? [],
      needsPlanningSectionLabel: pipeline.todaysFocusPresentation.needsPlanningSectionLabel,
      progress: input.dashboardProps.progress,
    }

    const propsReport = analyzeDashboardFocusPropsIntegrity(
      pipeline.todaysFocusPresentation,
      boundPresentation
    )
    const propsIssue = propsReport.issues[0] ?? null

    stages.push({
      stage: 'dashboard_props',
      module: 'src/components/dashboard/GlobalDashboardView.tsx',
      function: 'DashboardTodaysFocusSection props',
      values: {
        integrityStatus: propsReport.status,
        remainingSameRef: input.dashboardProps.remaining === pipeline.todaysFocusPresentation.remaining,
        completedSameRef:
          input.dashboardProps.completedToday === pipeline.todaysFocusPresentation.completedToday,
        planningSameRef:
          (input.dashboardProps.needsPlanningNextPeriod ?? []) ===
          pipeline.todaysFocusPresentation.needsPlanningNextPeriod,
        progressSameRef: input.dashboardProps.progress === pipeline.todaysFocusPresentation.progress,
        propsIssue,
        propsIssues: propsReport.issues,
      },
    })

    if (!divergence && propsReport.status === 'error') {
      const primaryIssue =
        propsReport.issues.find((issue) => issue.severity === 'error') ?? propsReport.issues[0]
      divergence = {
        stage: 'dashboard_props',
        field: primaryIssue.field,
        expected: primaryIssue.expected,
        actual: primaryIssue.actual,
        module: primaryIssue.module,
        function: primaryIssue.function,
        reason: primaryIssue.reason,
        remainingHabitIds: pipeline.todaysFocusPresentation.remaining.map((item) => item.habitId),
        completedHabitIds: pipeline.todaysFocusPresentation.completedToday.map((item) => item.habitId),
        planningHabitIds: pipeline.todaysFocusPresentation.needsPlanningNextPeriod.map(
          (item) => item.habitId
        ),
        summaryIds: pipeline.todaySummaries.map((summary) => summary.habitId),
        summaryIdentityHashes: pipeline.todaySummaries.map(hashDashboardSummaryIdentity),
      }
    }
  }

  const navigableByHabitId = new Map(
    pipeline.navigableSummaries.map((item) => [item.summary.habitId, item.summary])
  )
  const habitById = new Map(input.activeHabits.map((habit) => [habit.id, habit]))

  const remainingFocusItems = renderModel.remaining.map((item) =>
    buildItemTrace({
      item,
      navigableSummary: navigableByHabitId.get(item.habitId) ?? null,
      goalMemberSummary: findGoalMemberSummary(input.goalIndex, item.habitId),
      focusTrace: traceFocusInclusionForHabit(focusInput, item.habitId),
    })
  )

  stages.push({
    stage: 'remaining_focus_cards',
    module: 'src/components/dashboard/DashboardTodaysFocusSection.tsx',
    function: 'FocusRecommendationCard',
    values: {
      cardCount: remainingFocusItems.length,
      items: remainingFocusItems,
    },
  })

  if (!divergence) {
    divergence = detectCompletedInRemainingDivergence({
      remainingItems: renderModel.remaining,
      referenceDate: input.referenceDate,
      habitById,
    })
  }

  if (!divergence) {
    const focusRemainingIds = pipeline.todaysFocusPresentation.remaining.map((item) => item.habitId)
    const renderRemainingIds = renderModel.remaining.map((item) => item.habitId)
    if (focusRemainingIds.join(',') !== renderRemainingIds.join(',')) {
      divergence = {
        stage: 'dashboard_todays_focus_section',
        field: 'remaining',
        expected: focusRemainingIds,
        actual: renderRemainingIds,
        module: 'src/lib/presentation/dashboard-todays-focus-render.ts',
        function: 'buildDashboardTodaysFocusRenderModel',
        reason: 'Render model remaining items diverged from composeTodaysFocus().remaining.',
      }
    }
  }

  return {
    referenceDate: input.referenceDate,
    stages,
    remainingFocusItems,
    candidatePoolHabitIds,
    divergence,
    summaryPipelinePaths: [...DASHBOARD_SUMMARY_PIPELINE_PATHS],
  }
}

export function printDashboardPipelineTrace(report: DashboardPipelineTraceReport): void {
  logDashboardPipelineTrace(report)
}
