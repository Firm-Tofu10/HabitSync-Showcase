import type { LogDisplayRecord } from '@/lib/analytics/types'
import { buildCustomCheckoffPlatformSummary } from '@/lib/archetypes/custom-platform-summary'
import { getCalendarWeekRange } from '@/lib/consistency/calendar-week'
import type { Database } from '@/lib/database.types'
import { buildExpectationHealthInput } from '@/lib/health/build-expectation-health-input'
import { evaluateExpectationHealth } from '@/lib/health/expectation-health'
import {
  traceCountCheckoffSessionsInCalendarWeek,
  type CheckoffSessionCountRowTrace,
} from '@/lib/habits/checkoff-expectation-progress'
import { resolveHabitExpectation } from '@/lib/habits/habit-expectation-defaults'
import { getPresentationHabitDayReference } from '@/lib/presentation/habit-day-reference'
import {
  DEFAULT_PREVIOUS_DAY_CUTOFF,
  type UserTimeSettings,
} from '@/lib/logs/user-time-settings'
import { resolvePerformedDateKey, resolvePerformedAt } from '@/lib/logs/timestamps'
import { isHabitExpectationSatisfied } from '@/lib/presentation/expectation-satisfaction'
import { composeTodaysFocus, type FocusEngineInput } from '@/lib/focus/focus-engine'

type HabitRow = Database['public']['Tables']['habits']['Row']

export type CheckoffSessionCountRawRow = {
  id: string
  date: string | null
  created_at: string | null
  source: string
  habit_id: string
  metadata: unknown
  session_timestamp?: string | null
}

export type CheckoffSessionCountTraceInput = {
  habit: HabitRow
  /** Raw database rows before fetch mapping — optional but recommended for step 1. */
  rawRows?: readonly CheckoffSessionCountRawRow[]
  /** Mapped logs used by platform orchestration. */
  logs: LogDisplayRecord[]
  referenceDate: string
  timezone?: string
  timeSettings?: UserTimeSettings
  /** Optional focus context for acceptance trace (step 7). */
  focusInput?: FocusEngineInput | null
}

export type CheckoffSessionCountPipelineTrace = {
  habitId: string
  habitName: string
  referenceDate: string
  presentationReferenceDate: string
  timezone: string
  lateNightCutoff: string
  calendarWeek: { weekStart: string; weekEnd: string }
  rawRowTraces: CheckoffSessionCountRowTrace[]
  mappedRowTraces: CheckoffSessionCountRowTrace[]
  countingTrace: ReturnType<typeof traceCountCheckoffSessionsInCalendarWeek>
  platformSummary: {
    weekCount: number
    progressCount: number | null
    targetCount: number | null
    frequency: string
    expectationType: string
    evaluationState: string | null
    weekSessionCount: number | null
  }
  expectationSatisfied: boolean
  focus: {
    remainingFocusIncluded: boolean
    completedTodayIncluded: boolean
  } | null
  firstIncorrectStage: string | null
  acceptance: {
    databaseRows: number
    rowsInsideCalendarWeek: number
    rowsCounted: number
    platformProgressCount: number | null
    expectationState: string | null
    focusExpectationSatisfied: boolean
    remainingFocusExcluded: boolean
    completedIncluded: boolean
  }
}

function resolveTraceTimeSettings(input: CheckoffSessionCountTraceInput): UserTimeSettings {
  return (
    input.timeSettings ?? {
      timezone: input.timezone ?? 'UTC',
      previousDayCutoffTime: DEFAULT_PREVIOUS_DAY_CUTOFF,
    }
  )
}

function traceRawDatabaseRow(
  row: CheckoffSessionCountRawRow,
  habitId: string,
  weekStart: string,
  weekEnd: string
): CheckoffSessionCountRowTrace {
  const performedDateKey = resolvePerformedDateKey({
    date: row.date,
    session_timestamp: row.session_timestamp ?? null,
    created_at: row.created_at,
  })
  const performedAt = resolvePerformedAt({
    date: row.date,
    session_timestamp: row.session_timestamp ?? null,
    created_at: row.created_at,
  })

  if (row.habit_id !== habitId) {
    return {
      logId: row.id,
      performedDate: performedDateKey,
      createdAt: row.created_at,
      source: row.source,
      habitId: row.habit_id,
      metadata: row.metadata,
      included: false,
      reason: 'Wrong habit id',
      stage: 'fetchLogsForDisplay.mapLogDisplayRow',
    }
  }

  if (!performedDateKey || !performedAt) {
    return {
      logId: row.id,
      performedDate: performedDateKey,
      createdAt: row.created_at,
      source: row.source,
      habitId: row.habit_id,
      metadata: row.metadata,
      included: false,
      reason: 'Missing performed date or performed-at timestamp',
      stage: 'fetchLogsForDisplay.mapLogDisplayRow',
    }
  }

  if (performedDateKey < weekStart || performedDateKey > weekEnd) {
    return {
      logId: row.id,
      performedDate: performedDateKey,
      createdAt: row.created_at,
      source: row.source,
      habitId: row.habit_id,
      metadata: row.metadata,
      included: false,
      reason: 'Outside week',
      stage: 'countCheckoffSessionsInCalendarWeek',
      weekStart,
      weekEnd,
      calendarDay: performedDateKey,
      habitDay: performedDateKey,
    }
  }

  return {
    logId: row.id,
    performedDate: performedDateKey,
    createdAt: row.created_at,
    source: row.source,
    habitId: row.habit_id,
    metadata: row.metadata,
    included: true,
    reason: 'Inside calendar week',
    stage: 'countCheckoffSessionsInCalendarWeek',
    weekStart,
    weekEnd,
    calendarDay: performedDateKey,
    habitDay: performedDateKey,
  }
}

function traceMappedLogRow(
  log: LogDisplayRecord,
  habitId: string,
  weekStart: string,
  weekEnd: string
): CheckoffSessionCountRowTrace {
  if (log.date < weekStart || log.date > weekEnd) {
    return {
      logId: log.logId,
      performedDate: log.date,
      createdAt: log.loggedAt,
      source: log.source,
      habitId,
      metadata: null,
      included: false,
      reason: 'Outside week',
      stage: 'countCheckoffSessionsInCalendarWeek',
      weekStart,
      weekEnd,
      calendarDay: log.date,
      habitDay: log.date,
    }
  }

  return {
    logId: log.logId,
    performedDate: log.date,
    createdAt: log.loggedAt,
    source: log.source,
    habitId,
    metadata: null,
    included: true,
    reason: 'Inside calendar week',
    stage: 'countCheckoffSessionsInCalendarWeek',
    weekStart,
    weekEnd,
    calendarDay: log.date,
    habitDay: log.date,
  }
}

function detectFirstIncorrectStage(input: {
  rawRows: readonly CheckoffSessionCountRawRow[] | undefined
  rawRowTraces: CheckoffSessionCountRowTrace[]
  mappedLogCount: number
  mappedIncludedCount: number
  rowsCounted: number
  platformProgressCount: number | null
  targetCount: number
}): string | null {
  if (input.rawRows && input.rawRows.length !== input.mappedLogCount) {
    return 'fetchLogsForDisplay.mapLogDisplayRow'
  }

  const rawIncluded = input.rawRowTraces.filter((row) => row.included).length

  if (input.rawRows && rawIncluded !== input.mappedIncludedCount) {
    return 'fetchLogsForDisplay.mapLogDisplayRow'
  }

  if (input.mappedIncludedCount !== input.rowsCounted) {
    return 'countCheckoffSessionsInCalendarWeek'
  }

  if (input.platformProgressCount != null && input.platformProgressCount !== input.rowsCounted) {
    return 'buildExpectationHealthInput'
  }

  if (input.platformProgressCount != null && input.platformProgressCount >= input.targetCount) {
    return null
  }

  if (
    input.rawRows &&
    input.rawRows.length >= input.targetCount &&
    input.rowsCounted < input.targetCount
  ) {
    return 'countCheckoffSessionsInCalendarWeek'
  }

  return null
}

/** Development-only trace of weekly checkoff session counting from DB rows through Focus. */
export function traceCheckoffSessionCountPipeline(
  input: CheckoffSessionCountTraceInput
): CheckoffSessionCountPipelineTrace {
  const timeSettings = resolveTraceTimeSettings(input)
  const calendarWeek = getCalendarWeekRange(input.referenceDate)
  const expectation = resolveHabitExpectation(input.habit.archetype_config, input.habit.name)
  const presentationReferenceDate = getPresentationHabitDayReference(timeSettings)

  const rawRowTraces = (input.rawRows ?? []).map((row) =>
    traceRawDatabaseRow(row, input.habit.id, calendarWeek.weekStart, calendarWeek.weekEnd)
  )

  const mappedRowTraces = input.logs.map((log) =>
    traceMappedLogRow(log, input.habit.id, calendarWeek.weekStart, calendarWeek.weekEnd)
  )

  const countingTrace = traceCountCheckoffSessionsInCalendarWeek(
    input.logs,
    input.referenceDate,
    input.habit.id
  )

  const summary = buildCustomCheckoffPlatformSummary({
    habit: input.habit,
    logs: input.logs,
    referenceDate: input.referenceDate,
  })

  const evaluation = summary.habitHealth?.expectationEvaluation ?? null
  const weekCount = countingTrace.finalCount

  const healthInput = buildExpectationHealthInput({
    habitName: input.habit.name,
    archetypeId: 'custom',
    archetypeConfig: input.habit.archetype_config,
    referenceDate: input.referenceDate,
    activeDaysThisWeek: summary.habitConsistency?.activeDaysThisWeek ?? 0,
    weekCount,
    completionRate7d: summary.habitConsistency?.attendanceRate7d,
    activeToday: summary.habitConsistency?.lastActiveDate === input.referenceDate,
  })

  void evaluateExpectationHealth(healthInput, input.referenceDate, 'custom')

  const expectationSatisfied = isHabitExpectationSatisfied(summary, input.referenceDate, {
    expectation,
  })

  let focus: CheckoffSessionCountPipelineTrace['focus'] = null
  if (input.focusInput) {
    const focusPresentation = composeTodaysFocus(input.focusInput)
    focus = {
      remainingFocusIncluded: focusPresentation.remaining.some(
        (item) => item.habitId === input.habit.id
      ),
      completedTodayIncluded: focusPresentation.completedToday.some(
        (item) => item.habitId === input.habit.id
      ),
    }
  }

  const mappedIncludedCount = mappedRowTraces.filter((row) => row.included).length
  const firstIncorrectStage = detectFirstIncorrectStage({
    rawRows: input.rawRows,
    rawRowTraces,
    mappedLogCount: input.logs.length,
    mappedIncludedCount,
    rowsCounted: countingTrace.finalCount,
    platformProgressCount: evaluation?.progressCount ?? null,
    targetCount: expectation.targetCount,
  })

  return {
    habitId: input.habit.id,
    habitName: input.habit.name,
    referenceDate: input.referenceDate,
    presentationReferenceDate,
    timezone: timeSettings.timezone,
    lateNightCutoff: timeSettings.previousDayCutoffTime ?? DEFAULT_PREVIOUS_DAY_CUTOFF,
    calendarWeek,
    rawRowTraces,
    mappedRowTraces,
    countingTrace,
    platformSummary: {
      weekCount,
      progressCount: evaluation?.progressCount ?? null,
      targetCount: evaluation?.targetCount ?? null,
      frequency: expectation.frequency,
      expectationType: expectation.frequency,
      evaluationState: evaluation?.state ?? null,
      weekSessionCount: summary.activitySummary?.weekSessionCount ?? null,
    },
    expectationSatisfied,
    focus,
    firstIncorrectStage,
    acceptance: {
      databaseRows: input.rawRows?.length ?? input.logs.length,
      rowsInsideCalendarWeek: mappedIncludedCount,
      rowsCounted: countingTrace.finalCount,
      platformProgressCount: evaluation?.progressCount ?? null,
      expectationState: evaluation?.state ?? null,
      focusExpectationSatisfied: expectationSatisfied,
      remainingFocusExcluded: focus ? !focus.remainingFocusIncluded : false,
      completedIncluded: focus?.completedTodayIncluded ?? false,
    },
  }
}

function formatRowTrace(row: CheckoffSessionCountRowTrace): string {
  const status = row.included ? '✓ Included' : '✗ Excluded'
  const lines = [
    `[${row.logId}] ${status}`,
    `  performed date: ${row.performedDate ?? '—'}`,
    `  created at: ${row.createdAt ?? '—'}`,
    `  source: ${row.source}`,
    `  habit id: ${row.habitId}`,
    `  metadata: ${JSON.stringify(row.metadata)}`,
    `  Reason: ${row.reason}`,
  ]

  if (row.weekStart && row.weekEnd) {
    lines.push(`  Week: ${row.weekStart} → ${row.weekEnd}`)
    lines.push(`  Calendar day: ${row.calendarDay ?? '—'}`)
    lines.push(`  Habit day: ${row.habitDay ?? '—'}`)
  }

  if (row.stage) {
    lines.push(`  Stage: ${row.stage}`)
  }

  return lines.join('\n')
}

/** Pretty-print the checkoff session count pipeline trace for development consoles. */
export function printCheckoffSessionCountTrace(trace: CheckoffSessionCountPipelineTrace): void {
  const header = [
    '=== Checkoff Session Count Trace ===',
    `Habit: ${trace.habitName}`,
    `Reference date: ${trace.referenceDate}`,
    `Presentation reference date: ${trace.presentationReferenceDate}`,
    `Timezone: ${trace.timezone}`,
    `Late-night cutoff: ${trace.lateNightCutoff}`,
    `Calendar week: ${trace.calendarWeek.weekStart} → ${trace.calendarWeek.weekEnd}`,
    '',
    '--- Step 1: Raw database rows ---',
  ]

  if (trace.rawRowTraces.length === 0) {
    header.push('(no raw rows supplied — using mapped logs only)')
  } else {
    for (const row of trace.rawRowTraces) {
      header.push(formatRowTrace(row))
    }
  }

  header.push('', '--- Step 2: Mapped logs / week assignment ---')
  for (const row of trace.mappedRowTraces) {
    header.push(formatRowTrace(row))
  }

  header.push(
    '',
    '--- Step 3: countCheckoffSessionsInCalendarWeek ---',
    `Input rows: ${trace.countingTrace.inputRowCount}`,
    `Rows after filtering: ${trace.countingTrace.filteredRowCount}`,
    `Rows counted: ${trace.countingTrace.finalCount}`,
    `Final count: ${trace.countingTrace.finalCount}`
  )

  for (const row of trace.countingTrace.rows) {
    header.push(formatRowTrace(row))
  }

  header.push(
    '',
    '--- Step 4: Platform summary (before buildExpectationHealthInput) ---',
    `weekCount: ${trace.platformSummary.weekCount}`,
    `progressCount: ${trace.platformSummary.progressCount}`,
    `targetCount: ${trace.platformSummary.targetCount}`,
    `frequency: ${trace.platformSummary.frequency}`,
    `expectation type: ${trace.platformSummary.expectationType}`,
    `weekSessionCount: ${trace.platformSummary.weekSessionCount}`,
    `evaluation state: ${trace.platformSummary.evaluationState}`,
    '',
    '--- Step 7: Acceptance ---',
    `Database rows: ${trace.acceptance.databaseRows}`,
    `Rows inside calendar week: ${trace.acceptance.rowsInsideCalendarWeek}`,
    `Rows counted: ${trace.acceptance.rowsCounted}`,
    `Platform Summary progressCount: ${trace.acceptance.platformProgressCount}`,
    `Expectation state: ${trace.acceptance.expectationState}`,
    `Focus expectationSatisfied: ${trace.acceptance.focusExpectationSatisfied}`,
    `Remaining Focus excluded: ${trace.acceptance.remainingFocusExcluded}`,
    `Completed included: ${trace.acceptance.completedIncluded}`
  )

  if (trace.firstIncorrectStage) {
    header.push('', `FIRST INCORRECT STAGE: ${trace.firstIncorrectStage}`)
  } else if (trace.acceptance.rowsCounted >= (trace.platformSummary.targetCount ?? 0)) {
    header.push('', 'Pipeline consistent — no incorrect stage detected.')
  }

  console.info(header.join('\n'))
}
