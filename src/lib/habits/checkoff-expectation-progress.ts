import type { LogDisplayRecord } from '@/lib/analytics/types'
import {
  isCheckoffSuccessfulCompletion,
  resolveCheckoffCompletionOutcome,
} from '@/lib/habits/checkoff-completion-outcome'
import { getCalendarWeekRange } from '@/lib/consistency/calendar-week'
import type { HabitExpectation } from '@/lib/habits/habit-expectation'
import { getSessionDate } from '@/lib/human-performance/training-dates'

export type CheckoffSessionCountRowTrace = {
  logId: string
  performedDate: string | null
  createdAt: string | null
  source: string
  habitId: string
  metadata: unknown
  included: boolean
  reason: string
  stage?: string
  weekStart?: string
  weekEnd?: string
  calendarDay?: string
  habitDay?: string
  lateNightAdjustment?: string
}

export type CheckoffSessionCountTraceResult = {
  referenceDate: string
  weekStart: string
  weekEnd: string
  inputRowCount: number
  filteredRowCount: number
  finalCount: number
  rows: CheckoffSessionCountRowTrace[]
}

function traceCheckoffSessionRow(input: {
  log: LogDisplayRecord
  habitId: string
  weekStart: string
  weekEnd: string
  referenceDate: string
}): CheckoffSessionCountRowTrace {
  const performedDate = getSessionDate(input.log)
  const outcome = resolveCheckoffCompletionOutcome(input.log.metadata)
  const successful = isCheckoffSuccessfulCompletion(input.log)
  const inWeek = performedDate >= input.weekStart && performedDate <= input.weekEnd
  const included = successful && inWeek

  let reason = 'Inside calendar week'
  if (!successful) {
    reason = `Excluded outcome (${outcome})`
  } else if (!inWeek) {
    reason = 'Outside week'
  }

  return {
    logId: input.log.logId,
    performedDate,
    createdAt: input.log.loggedAt,
    source: input.log.source,
    habitId: input.habitId,
    metadata: input.log.metadata ?? null,
    included,
    reason,
    stage: 'countCheckoffSessionsInCalendarWeek',
    weekStart: input.weekStart,
    weekEnd: input.weekEnd,
    calendarDay: performedDate,
    habitDay: performedDate,
    lateNightAdjustment: `Reference habit day ${input.referenceDate}`,
  }
}

/** Development trace for weekly checkoff session counting. */
export function traceCountCheckoffSessionsInCalendarWeek(
  logs: LogDisplayRecord[],
  referenceDate: string,
  habitId = 'unknown'
): CheckoffSessionCountTraceResult {
  const { weekStart, weekEnd } = getCalendarWeekRange(referenceDate)
  const rows = logs.map((log) =>
    traceCheckoffSessionRow({ log, habitId, weekStart, weekEnd, referenceDate })
  )
  const filteredRows = rows.filter((row) => row.included)

  return {
    referenceDate,
    weekStart,
    weekEnd,
    inputRowCount: logs.length,
    filteredRowCount: filteredRows.length,
    finalCount: filteredRows.length,
    rows,
  }
}

/** Calendar-week successful checkoff sessions — excludes explicit `no` outcomes. */
export function countCheckoffSessionsInCalendarWeek(
  logs: LogDisplayRecord[],
  referenceDate: string
): number {
  return traceCountCheckoffSessionsInCalendarWeek(logs, referenceDate).finalCount
}

export function isSessionTargetExpectationFrequency(
  frequency: HabitExpectation['frequency']
): boolean {
  return frequency === 'weekly' || frequency === 'workdays'
}

export function resolveCheckoffSessionTargetProgressCount(input: {
  expectation: HabitExpectation
  logs: LogDisplayRecord[]
  referenceDate: string
  activeDaysThisWeek: number
}): number {
  if (isSessionTargetExpectationFrequency(input.expectation.frequency)) {
    return countCheckoffSessionsInCalendarWeek(input.logs, input.referenceDate)
  }

  return input.activeDaysThisWeek
}
