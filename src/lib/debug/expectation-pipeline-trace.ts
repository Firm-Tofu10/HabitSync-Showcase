import type { LogDisplayRecord } from '@/lib/analytics/types'
import { buildCustomCheckoffPlatformSummary } from '@/lib/archetypes/custom-platform-summary'
import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import { getCalendarWeekRange } from '@/lib/consistency/calendar-week'
import type { Database } from '@/lib/database.types'
import type { GoalDashboardIndex } from '@/lib/goals/goal-dashboard'
import { buildExpectationHealthInput } from '@/lib/health/build-expectation-health-input'
import { evaluateExpectationHealth } from '@/lib/health/expectation-health'
import {
  countCheckoffSessionsInCalendarWeek,
  resolveCheckoffSessionTargetProgressCount,
} from '@/lib/habits/checkoff-expectation-progress'
import { resolveHabitExpectation } from '@/lib/habits/habit-expectation-defaults'
import type { HabitRelationship } from '@/lib/habits/habit-relationship-types'
import {
  composeTodaysFocus,
  traceFocusInclusionForHabit,
  type FocusEngineInput,
} from '@/lib/focus/focus-engine'
import { isHabitExpectationImpossible } from '@/lib/focus/focus-planning-presentation'
import type { DashboardNavigableSummary } from '@/lib/presentation/dashboard-portfolio-groups'
import {
  isHabitExpectationSatisfied,
  resolveHabitExpectationSatisfiedForMember,
} from '@/lib/presentation/expectation-satisfaction'

type HabitRow = Database['public']['Tables']['habits']['Row']

export type ExpectationPipelineStageId =
  | 'database'
  | 'platform_summary'
  | 'expectation_input'
  | 'expectation_evaluation'
  | 'presentation_satisfaction'
  | 'equivalent_resolution'
  | 'completion_groups'
  | 'focus_candidate_pool'
  | 'remaining_focus_filter'
  | 'dashboard_render'

export type ExpectationPipelineStageSnapshot = {
  stage: ExpectationPipelineStageId
  module: string
  function: string
  values: Record<string, unknown>
}

export type ExpectationPipelineDivergence = {
  stage: ExpectationPipelineStageId
  field: string
  expected: unknown
  actual: unknown
  module: string
  function: string
  reason: string
}

export type ExpectationPipelineHabitReport = {
  habitId: string
  habitName: string
  referenceDate: string
  calendarWeek: { weekStart: string; weekEnd: string }
  stages: ExpectationPipelineStageSnapshot[]
  divergence: ExpectationPipelineDivergence | null
  summary: {
    frequency: string
    targetCount: number
    progressCount: number | null
    weekSessionCount: number
    activeDaysThisWeek: number | null
    expectationEvaluationState: string | null
    expectationSatisfied: boolean
    confidence: number | null
    equivalentGroup: string | null
    equivalentSatisfied: boolean
    completionGroup: string | null
    completionSatisfied: boolean | null
    isImpossible: boolean
    remainingFocusIncluded: boolean
    reasonIncluded: string | null
    reasonExcluded: string | null
    focusScore: number | null
    dashboardProgressCompleted: number | null
    dashboardProgressTotal: number | null
  }
}

export type ExpectationPipelineTraceInput = {
  habit: HabitRow
  logs: LogDisplayRecord[]
  referenceDate: string
  timezone: string
  relationships?: readonly HabitRelationship[]
  goalIndex?: GoalDashboardIndex | null
  navigableSummaries?: readonly DashboardNavigableSummary[]
  habits?: readonly HabitRow[]
}

function performedDatesThisWeek(logs: LogDisplayRecord[], referenceDate: string): string[] {
  const { weekStart, weekEnd } = getCalendarWeekRange(referenceDate)
  const dates = new Set<string>()

  for (const log of logs) {
    if (log.date >= weekStart && log.date <= weekEnd) {
      dates.add(log.date)
    }
  }

  return [...dates].sort()
}

function buildEquivalentGroupLabel(
  habitId: string,
  relationships: readonly HabitRelationship[],
  habitNameById: Map<string, string>
): string | null {
  for (const relationship of relationships) {
    if (relationship.relationshipType !== 'equivalent') {
      continue
    }

    if (relationship.sourceHabitId === habitId || relationship.targetHabitId === habitId) {
      const source = habitNameById.get(relationship.sourceHabitId) ?? relationship.sourceHabitId
      const target = habitNameById.get(relationship.targetHabitId) ?? relationship.targetHabitId
      return `${source} ↔ ${target}`
    }
  }

  return null
}

function findCompletionGroup(
  habitId: string,
  goalIndex: GoalDashboardIndex | null | undefined
): { name: string; satisfiedToday: boolean } | null {
  if (!goalIndex) {
    return null
  }

  for (const portfolio of goalIndex.summaries) {
    for (const group of portfolio.completionGroups) {
      if (group.members.some((member) => member.habitId === habitId)) {
        return { name: group.name, satisfiedToday: group.satisfiedToday }
      }
    }
  }

  return null
}

function detectProgressDivergence(input: {
  stage: ExpectationPipelineStageId
  module: string
  function: string
  expectedProgressCount: number
  actualProgressCount: number | null | undefined
  reason: string
}): ExpectationPipelineDivergence | null {
  if (input.actualProgressCount == null || input.actualProgressCount !== input.expectedProgressCount) {
    return {
      stage: input.stage,
      field: 'progressCount',
      expected: input.expectedProgressCount,
      actual: input.actualProgressCount ?? null,
      module: input.module,
      function: input.function,
      reason: input.reason,
    }
  }

  return null
}

/** Development-only deterministic trace of the expectation → focus pipeline for one habit. */
export function traceExpectationPipeline(
  input: ExpectationPipelineTraceInput
): ExpectationPipelineHabitReport {
  const {
    habit,
    logs,
    referenceDate,
    timezone,
    relationships = [],
    goalIndex = null,
  } = input

  const calendarWeek = getCalendarWeekRange(referenceDate)
  const expectation = resolveHabitExpectation(habit.archetype_config, habit.name)
  const weekSessionCount = countCheckoffSessionsInCalendarWeek(logs, referenceDate)
  const activeDaysThisWeek = performedDatesThisWeek(logs, referenceDate).length
  const stages: ExpectationPipelineStageSnapshot[] = []
  let divergence: ExpectationPipelineDivergence | null = null

  stages.push({
    stage: 'database',
    module: 'src/lib/debug/expectation-pipeline-trace.ts',
    function: 'traceExpectationPipeline',
    values: {
      habitName: habit.name,
      frequency: expectation.frequency,
      targetCount: expectation.targetCount,
      logCountThisCalendarWeek: weekSessionCount,
      performedDatesThisWeek: performedDatesThisWeek(logs, referenceDate),
      equivalentRelationships: relationships.filter(
        (relationship) =>
          relationship.relationshipType === 'equivalent' &&
          (relationship.sourceHabitId === habit.id || relationship.targetHabitId === habit.id)
      ),
    },
  })

  const summary =
    habit.activity_archetype_id === 'custom'
      ? buildCustomCheckoffPlatformSummary({ habit, logs, referenceDate })
      : null

  if (!summary) {
    return buildReport({
      habit,
      referenceDate,
      calendarWeek,
      stages,
      divergence: {
        stage: 'platform_summary',
        field: 'archetypeId',
        expected: 'custom',
        actual: habit.activity_archetype_id,
        module: 'src/lib/debug/expectation-pipeline-trace.ts',
        function: 'traceExpectationPipeline',
        reason: 'Trace helper currently supports checkoff/custom habits only.',
      },
      expectation,
      weekSessionCount,
      activeDaysThisWeek,
      summary: null,
      focusTrace: null,
      focusPresentation: null,
      expectationSatisfied: false,
    })
  }

  const evaluation = summary.habitHealth?.expectationEvaluation ?? null
  stages.push({
    stage: 'platform_summary',
    module: 'src/lib/archetypes/custom-platform-summary.ts',
    function: 'buildCustomCheckoffPlatformSummary',
    values: {
      progressCount: evaluation?.progressCount ?? null,
      targetCount: evaluation?.targetCount ?? null,
      expectationEvaluationState: evaluation?.state ?? null,
      activeDaysThisWeek: summary.habitConsistency?.activeDaysThisWeek ?? null,
      weekSessionCount: summary.activitySummary?.weekSessionCount ?? null,
      progressLabel: evaluation?.progressLabel ?? null,
    },
  })

  divergence =
    divergence ??
    detectProgressDivergence({
      stage: 'platform_summary',
      module: 'src/lib/archetypes/custom-platform-summary.ts',
      function: 'buildCustomCheckoffPlatformSummary',
      expectedProgressCount: weekSessionCount,
      actualProgressCount: evaluation?.progressCount,
      reason:
        'Platform summary must feed session-based progressCount for weekly/workday session targets.',
    })

  const expectationProgressCount = resolveCheckoffSessionTargetProgressCount({
    expectation,
    logs,
    referenceDate,
    activeDaysThisWeek: summary.habitConsistency?.activeDaysThisWeek ?? activeDaysThisWeek,
  })

  const expectationInput = buildExpectationHealthInput({
    habitName: habit.name,
    archetypeId: 'custom',
    archetypeConfig: habit.archetype_config,
    referenceDate,
    activeDaysThisWeek: summary.habitConsistency?.activeDaysThisWeek ?? 0,
    weekCount: expectationProgressCount,
  })

  stages.push({
    stage: 'expectation_input',
    module: 'src/lib/health/build-expectation-health-input.ts',
    function: 'buildExpectationHealthInput',
    values: {
      progressCount: expectationInput.progressCount,
      targetCount: expectationInput.expectation.targetCount,
      frequency: expectationInput.expectation.frequency,
      weekCount: expectationProgressCount,
      activeDaysThisWeek: summary.habitConsistency?.activeDaysThisWeek ?? null,
    },
  })

  if (!divergence) {
    divergence = detectProgressDivergence({
      stage: 'expectation_input',
      module: 'src/lib/health/build-expectation-health-input.ts',
      function: 'buildExpectationHealthInput',
      expectedProgressCount: weekSessionCount,
      actualProgressCount: expectationInput.progressCount,
      reason: 'Expectation input progressCount must match calendar-week session count.',
    })
  }

  const directEvaluation = evaluateExpectationHealth(expectationInput, referenceDate, 'custom')
  stages.push({
    stage: 'expectation_evaluation',
    module: 'src/lib/health/expectation-health.ts',
    function: 'evaluateExpectationHealth',
    values: {
      state: directEvaluation.state,
      progressCount: directEvaluation.progressCount,
      targetCount: directEvaluation.targetCount,
      progressLabel: directEvaluation.progressLabel,
    },
  })

  if (!divergence) {
    divergence = detectProgressDivergence({
      stage: 'expectation_evaluation',
      module: 'src/lib/health/expectation-health.ts',
      function: 'evaluateExpectationHealth',
      expectedProgressCount: weekSessionCount,
      actualProgressCount: directEvaluation.progressCount,
      reason: 'Expectation evaluation must preserve session-based progressCount.',
    })
  }

  const expectationSatisfied = isHabitExpectationSatisfied(summary, referenceDate, { expectation })
  const memberSatisfied = resolveHabitExpectationSatisfiedForMember({
    platformSummary: summary,
    habitName: habit.name,
    archetypeConfig: habit.archetype_config,
    referenceDate,
  })

  stages.push({
    stage: 'presentation_satisfaction',
    module: 'src/lib/presentation/expectation-satisfaction.ts',
    function: 'isHabitExpectationSatisfied',
    values: {
      expectationSatisfied,
      memberSatisfied,
      evaluationState: evaluation?.state ?? null,
      evaluationProgressCount: evaluation?.progressCount ?? null,
      evaluationTargetCount: evaluation?.targetCount ?? null,
    },
  })

  if (!divergence && expectationSatisfied !== memberSatisfied) {
    divergence = {
      stage: 'presentation_satisfaction',
      field: 'expectationSatisfied',
      expected: memberSatisfied,
      actual: expectationSatisfied,
      module: 'src/lib/presentation/expectation-satisfaction.ts',
      function: 'resolveHabitExpectationSatisfiedForMember',
      reason: 'Canonical member satisfaction diverged from direct satisfaction check.',
    }
  }

  if (!divergence && weekSessionCount >= expectation.targetCount && !expectationSatisfied) {
    divergence = {
      stage: 'presentation_satisfaction',
      field: 'expectationSatisfied',
      expected: true,
      actual: false,
      module: 'src/lib/presentation/expectation-satisfaction.ts',
      function: 'isHabitExpectationSatisfied',
      reason:
        'Weekly session target is met in database but presentation satisfaction returned false.',
    }
  }

  const habits = input.habits ?? [habit]
  const habitNameById = new Map(habits.map((row) => [row.id, row.name]))
  const equivalentGroup = buildEquivalentGroupLabel(habit.id, relationships, habitNameById)
  const equivalentMemberIds = relationships
    .filter(
      (relationship) =>
        relationship.relationshipType === 'equivalent' &&
        (relationship.sourceHabitId === habit.id || relationship.targetHabitId === habit.id)
    )
    .flatMap((relationship) => [relationship.sourceHabitId, relationship.targetHabitId])

  const navigableSummaries =
    input.navigableSummaries ??
    habits.map((row) => ({
      href: `/habit/${row.id}`,
      summary:
        row.id === habit.id
          ? summary
          : buildCustomCheckoffPlatformSummary({
              habit: row,
              logs: row.id === habit.id ? logs : [],
              referenceDate,
            }),
    }))

  const equivalentSatisfied = equivalentMemberIds.some((memberId) => {
    if (memberId === habit.id) {
      return expectationSatisfied
    }

    const memberHabit = habits.find((row) => row.id === memberId)
    const memberSummary = navigableSummaries.find((item) => item.summary.habitId === memberId)?.summary
    if (!memberHabit || !memberSummary) {
      return false
    }

    const memberExpectation = resolveHabitExpectation(memberHabit.archetype_config, memberHabit.name)
    return isHabitExpectationSatisfied(memberSummary, referenceDate, {
      expectation: memberExpectation,
    })
  })

  stages.push({
    stage: 'equivalent_resolution',
    module: 'src/lib/focus/focus-engine.ts',
    function: 'buildEquivalenceClusters',
    values: {
      equivalentGroup,
      equivalentMemberIds,
      equivalentSatisfied,
    },
  })

  const completionGroup = findCompletionGroup(habit.id, goalIndex)
  stages.push({
    stage: 'completion_groups',
    module: 'src/lib/goals/goal-completion-groups.ts',
    function: 'composeGoalCompletionGroupsPresentation',
    values: {
      completionGroup: completionGroup?.name ?? null,
      completionSatisfied: completionGroup?.satisfiedToday ?? null,
    },
  })

  const focusInput: FocusEngineInput = {
    navigableSummaries,
    goalIndex,
    habits,
    relationships,
    referenceDate,
    timezone,
  }

  const focusTrace = traceFocusInclusionForHabit(focusInput, habit.id)
  const focusPresentation = composeTodaysFocus(focusInput)

  stages.push({
    stage: 'focus_candidate_pool',
    module: 'src/lib/focus/focus-engine.ts',
    function: 'buildFocusCandidates',
    values: {
      inCandidatePool: focusTrace.inCandidatePool,
      expectedToday: focusTrace.expectedToday,
      directlyCompleted: focusTrace.directlyCompleted,
      focusScore: focusTrace.focusScore,
      focusReason: focusTrace.focusReason,
    },
  })

  stages.push({
    stage: 'remaining_focus_filter',
    module: 'src/lib/focus/focus-engine.ts',
    function: 'composeTodaysFocus',
    values: {
      remainingFocusIncluded: focusTrace.inRemainingFocus,
      inCompletedToday: focusTrace.inCompletedToday,
      inNeedsPlanning: focusTrace.inNeedsPlanning,
      reasonIncluded: focusTrace.reasonIncluded,
      reasonExcluded: focusTrace.reasonExcluded,
      filterSteps: focusTrace.filterSteps,
    },
  })

  stages.push({
    stage: 'dashboard_render',
    module: 'src/components/dashboard/GlobalDashboardView.tsx',
    function: 'DashboardTodaysFocusSection',
    values: {
      focusProgress: focusPresentation.progress,
      remainingHabitIds: focusPresentation.remaining.map((item) => item.habitId),
      completedTodayHabitIds: focusPresentation.completedToday.map((item) => item.habitId),
      needsPlanningHabitIds: focusPresentation.needsPlanningNextPeriod.map((item) => item.habitId),
    },
  })

  if (!divergence && weekSessionCount >= expectation.targetCount && focusTrace.inRemainingFocus) {
    divergence = {
      stage: 'remaining_focus_filter',
      field: 'remainingFocusIncluded',
      expected: false,
      actual: true,
      module: 'src/lib/focus/focus-engine.ts',
      function: 'composeTodaysFocus',
      reason:
        focusTrace.reasonExcluded ??
        'Focus filter kept a satisfied weekly habit in Remaining Focus.',
    }
  }

  return buildReport({
    habit,
    referenceDate,
    calendarWeek,
    stages,
    divergence,
    expectation,
    weekSessionCount,
    activeDaysThisWeek: summary.habitConsistency?.activeDaysThisWeek ?? activeDaysThisWeek,
    summary,
    focusTrace,
    focusPresentation,
    equivalentGroup,
    equivalentSatisfied,
    completionGroup,
    expectationSatisfied,
  })
}

function buildReport(input: {
  habit: HabitRow
  referenceDate: string
  calendarWeek: { weekStart: string; weekEnd: string }
  stages: ExpectationPipelineStageSnapshot[]
  divergence: ExpectationPipelineDivergence | null
  expectation: ReturnType<typeof resolveHabitExpectation>
  weekSessionCount: number
  activeDaysThisWeek: number | null
  summary: HabitPlatformSummary | null
  focusTrace: ReturnType<typeof traceFocusInclusionForHabit> | null
  focusPresentation: ReturnType<typeof composeTodaysFocus> | null
  equivalentGroup?: string | null
  equivalentSatisfied?: boolean
  completionGroup?: { name: string; satisfiedToday: boolean } | null
  expectationSatisfied: boolean
}): ExpectationPipelineHabitReport {
  const evaluation = input.summary?.habitHealth?.expectationEvaluation ?? null

  return {
    habitId: input.habit.id,
    habitName: input.habit.name,
    referenceDate: input.referenceDate,
    calendarWeek: input.calendarWeek,
    stages: input.stages,
    divergence: input.divergence,
    summary: {
      frequency: input.expectation.frequency,
      targetCount: input.expectation.targetCount,
      progressCount: evaluation?.progressCount ?? null,
      weekSessionCount: input.weekSessionCount,
      activeDaysThisWeek: input.activeDaysThisWeek,
      expectationEvaluationState: evaluation?.state ?? null,
      expectationSatisfied: input.expectationSatisfied,
      confidence: input.summary?.habitHealth?.confidence ?? null,
      equivalentGroup: input.equivalentGroup ?? null,
      equivalentSatisfied: input.equivalentSatisfied ?? false,
      completionGroup: input.completionGroup?.name ?? null,
      completionSatisfied: input.completionGroup?.satisfiedToday ?? null,
      isImpossible: input.summary ? isHabitExpectationImpossible(input.summary) : false,
      remainingFocusIncluded: input.focusTrace?.inRemainingFocus ?? false,
      reasonIncluded: input.focusTrace?.reasonIncluded ?? null,
      reasonExcluded: input.focusTrace?.reasonExcluded ?? null,
      focusScore: input.focusTrace?.focusScore ?? null,
      dashboardProgressCompleted: input.focusPresentation?.progress.completed ?? null,
      dashboardProgressTotal: input.focusPresentation?.progress.total ?? null,
    },
  }
}

/** Pretty-print a trace report to the console — development only. */
export function printExpectationPipelineTrace(report: ExpectationPipelineHabitReport): void {
  if (process.env.NODE_ENV === 'production') {
    return
  }

  console.group(`[ExpectationPipelineTrace] ${report.habitName} (${report.habitId})`)
  console.table(report.summary)
  console.log('Calendar week:', report.calendarWeek)

  for (const stage of report.stages) {
    console.group(`${stage.stage} · ${stage.module} · ${stage.function}`)
    console.table(stage.values)
    console.groupEnd()
  }

  if (report.divergence) {
    console.error('[PIPELINE DIVERGENCE]', report.divergence)
  } else {
    console.info('[PIPELINE OK] No divergence detected.')
  }

  console.groupEnd()
}

/** Convenience wrapper keyed by habit id. */
export function traceExpectationPipelineForHabitId(
  habitId: string,
  input: Omit<ExpectationPipelineTraceInput, 'habit'> & { habits: readonly HabitRow[] }
): ExpectationPipelineHabitReport | null {
  const habit = input.habits.find((row) => row.id === habitId)
  if (!habit) {
    return null
  }

  return traceExpectationPipeline({ ...input, habit })
}
