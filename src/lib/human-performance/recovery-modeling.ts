import { resolveCalendarReferenceDate } from '@/lib/logs'
import type { LogDisplayRecord } from '@/lib/analytics/types'

import type { ConsistencyProfile } from './consistency-analytics'
import { buildConsistencyProfile } from './consistency-analytics'
import {
  daysBetween,
  extractTrainingDates,
  subtractDays,
} from './training-dates'

export type RecoveryStatus =
  | 'active_training'
  | 'returning_from_break'
  | 'rust_risk'
  | 'recovery_in_progress'
  | 'recovered'
  | 'extended_inactivity'

export type RecoveryProfile = {
  status: RecoveryStatus
  daysSinceLastTraining: number | null
  daysSincePreviousBreak: number | null
  sessionsLast14Days: number
  evidence: string[]
  referenceDate: string
}

export type RecoveryModelingInput = {
  logs: LogDisplayRecord[]
  consistency?: ConsistencyProfile
  referenceDate?: string
}

const EXTENDED_INACTIVITY_DAYS = 14
const BREAK_THRESHOLD_DAYS = 7
const RUST_RISK_MIN_DAYS = 4
const RUST_RISK_MAX_DAYS = 7

function countSessionsInRange(
  logs: LogDisplayRecord[],
  rangeStart: string,
  rangeEnd: string
): number {
  return logs.filter((log) => {
    return log.date >= rangeStart && log.date <= rangeEnd
  }).length
}

function findMostRecentBreakGap(trainingDates: string[]): number | null {
  if (trainingDates.length < 2) return null
  const gaps = trainingDates.slice(1).map((date, index) =>
    daysBetween(trainingDates[index]!, date)
  )
  const maxGap = Math.max(...gaps)
  if (maxGap < BREAK_THRESHOLD_DAYS) return null

  const breakIndex = gaps.findIndex((gap) => gap === maxGap)
  if (breakIndex < 0) return null
  return daysBetween(trainingDates[breakIndex]!, trainingDates[breakIndex + 1]!)
}

export function buildRecoveryProfile(input: RecoveryModelingInput): RecoveryProfile {
  const referenceDate =
    resolveCalendarReferenceDate(input.referenceDate)
  const consistency =
    input.consistency ??
    buildConsistencyProfile({ logs: input.logs, referenceDate })
  const trainingDates = extractTrainingDates(input.logs)
  const lastTrainingDate = consistency.lastTrainingDate
  const daysSinceLastTraining =
    lastTrainingDate !== null
      ? daysBetween(lastTrainingDate, referenceDate)
      : null

  const lookbackStart = subtractDays(referenceDate, 14)
  const sessionsLast14Days = countSessionsInRange(
    input.logs,
    lookbackStart,
    referenceDate
  )

  const evidence: string[] = []
  if (lastTrainingDate) {
    evidence.push(`Last training: ${lastTrainingDate}`)
  }
  evidence.push(`Sessions in last 14 days: ${sessionsLast14Days}`)
  if (consistency.averageGapDays !== null) {
    evidence.push(`Average gap between training days: ${consistency.averageGapDays.toFixed(1)}`)
  }

  if (
    daysSinceLastTraining === null ||
    daysSinceLastTraining >= EXTENDED_INACTIVITY_DAYS
  ) {
    return {
      status: 'extended_inactivity',
      daysSinceLastTraining,
      daysSincePreviousBreak: findMostRecentBreakGap(trainingDates),
      sessionsLast14Days,
      evidence: [...evidence, 'No recent training activity detected.'],
      referenceDate,
    }
  }

  const recentBreakGap = findMostRecentBreakGap(
    trainingDates.filter((date) => date >= subtractDays(referenceDate, 30))
  )

  if (
    daysSinceLastTraining <= 3 &&
    recentBreakGap !== null &&
    recentBreakGap >= BREAK_THRESHOLD_DAYS
  ) {
    if (sessionsLast14Days < 4) {
      return {
        status: 'recovery_in_progress',
        daysSinceLastTraining,
        daysSincePreviousBreak: recentBreakGap,
        sessionsLast14Days,
        evidence: [
          ...evidence,
          'Recent return after a break with rebuilding volume.',
        ],
        referenceDate,
      }
    }

    return {
      status: 'returning_from_break',
      daysSinceLastTraining,
      daysSincePreviousBreak: recentBreakGap,
      sessionsLast14Days,
      evidence: [...evidence, 'Training resumed after an extended break.'],
      referenceDate,
    }
  }

  if (
    daysSinceLastTraining >= RUST_RISK_MIN_DAYS &&
    daysSinceLastTraining <= RUST_RISK_MAX_DAYS
  ) {
    return {
      status: 'rust_risk',
      daysSinceLastTraining,
      daysSincePreviousBreak: recentBreakGap,
      sessionsLast14Days,
      evidence: [...evidence, 'Gap since last session may affect sharpness.'],
      referenceDate,
    }
  }

  if (
    recentBreakGap !== null &&
    recentBreakGap >= BREAK_THRESHOLD_DAYS &&
    sessionsLast14Days >= 4 &&
    (consistency.averageGapDays ?? 99) <= 3
  ) {
    return {
      status: 'recovered',
      daysSinceLastTraining,
      daysSincePreviousBreak: recentBreakGap,
      sessionsLast14Days,
      evidence: [...evidence, 'Training rhythm restored after prior break.'],
      referenceDate,
    }
  }

  return {
    status: 'active_training',
    daysSinceLastTraining,
    daysSincePreviousBreak: recentBreakGap,
    sessionsLast14Days,
    evidence: [...evidence, 'Regular training pattern detected.'],
    referenceDate,
  }
}
