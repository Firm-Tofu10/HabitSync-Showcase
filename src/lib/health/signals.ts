import { daysBetween, subtractDays } from '@/lib/human-performance/training-dates'

import type { ConsistencyResult } from '@/lib/consistency'
import { missedActiveDaysInWindow, uniqueSortedDates } from '@/lib/consistency/rates'

import type {
  CompletionEvent,
  FrequencySpec,
  HabitBehavioralSignals,
  RecoveryPhase,
} from './types'

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value))
}

function clamp100(value: number): number {
  return Math.round(Math.max(0, Math.min(100, value)))
}

function computeGapsInWindow(
  performedDates: string[],
  referenceDate: string,
  windowDays: number
): number[] {
  const windowStart = subtractDays(referenceDate, windowDays - 1)
  const inWindow = performedDates.filter((date) => date >= windowStart && date <= referenceDate)
  const gaps: number[] = []
  for (let index = 1; index < inWindow.length; index += 1) {
    gaps.push(daysBetween(inWindow[index - 1]!, inWindow[index]!))
  }
  return gaps
}

function normalizeGapVariance(gaps: number[]): number {
  if (gaps.length === 0) {
    return 0
  }
  const mean = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length
  const variance =
    gaps.reduce((sum, gap) => sum + (gap - mean) ** 2, 0) / gaps.length
  const stdDev = Math.sqrt(variance)
  return clamp01(stdDev / 7)
}

function weeklyVolumeVariance(
  performedSet: Set<string>,
  referenceDate: string
): number {
  const weeklyCounts: number[] = []
  for (let weekIndex = 0; weekIndex < 4; weekIndex += 1) {
    const weekEnd = subtractDays(referenceDate, weekIndex * 7)
    const weekStart = subtractDays(weekEnd, 6)
    let count = 0
    for (const date of performedSet) {
      if (date >= weekStart && date <= weekEnd) {
        count += 1
      }
    }
    weeklyCounts.push(count)
  }

  if (weeklyCounts.every((count) => count === 0)) {
    return 0
  }

  const mean = weeklyCounts.reduce((sum, count) => sum + count, 0) / weeklyCounts.length
  if (mean === 0) {
    return 1
  }
  const variance =
    weeklyCounts.reduce((sum, count) => sum + (count - mean) ** 2, 0) /
    weeklyCounts.length
  const coefficient = Math.sqrt(variance) / mean
  return clamp01(coefficient)
}

function resolveRecoveryPhase(
  daysSinceLast: number | null,
  longestGapDays30d: number
): RecoveryPhase {
  if (daysSinceLast === null) {
    return 'dormant'
  }
  if (daysSinceLast > 21) {
    return 'dormant'
  }
  if (daysSinceLast > 5) {
    return 'disrupted'
  }
  if (longestGapDays30d > 5 && daysSinceLast <= 2) {
    return 'recovering'
  }
  return 'stable'
}

function recoveryPhaseScore(phase: RecoveryPhase): number {
  switch (phase) {
    case 'stable':
      return 85
    case 'recovering':
      return 65
    case 'disrupted':
      return 40
    case 'dormant':
      return 15
  }
}

function recencyScore(daysSinceLast: number | null): number {
  if (daysSinceLast === null) {
    return 0
  }
  if (daysSinceLast === 0) {
    return 100
  }
  if (daysSinceLast <= 2) {
    return 90
  }
  if (daysSinceLast <= 4) {
    return 70
  }
  if (daysSinceLast <= 7) {
    return 50
  }
  if (daysSinceLast <= 14) {
    return 30
  }
  return 10
}

function computeHabitAgeDays(habitCreatedAt: string, referenceDate: string): number {
  const createdKey = habitCreatedAt.slice(0, 10)
  return Math.max(0, daysBetween(createdKey, referenceDate))
}

export type ConsistencyRhythmInputs = Pick<
  ConsistencyResult,
  | 'attendanceRate7d'
  | 'attendanceRate30d'
  | 'attendanceRate90d'
  | 'longTermConsistencyScore'
  | 'daysSinceLastActive'
  | 'longestGapDays30d'
>

export type BuildBehavioralSignalsInput = {
  performedDateKeys: string[]
  completionEvents?: CompletionEvent[]
  referenceDate: string
  habitCreatedAt: string
  intendedFrequency: FrequencySpec
  /** Rhythm metrics from the Consistency Engine — Health does not recompute rates. */
  consistency: ConsistencyRhythmInputs
}

/**
 * Derives Health behavioral signals from performed-day history and Consistency outputs.
 * Attendance rates and longTermConsistencyScore are owned by the Consistency Engine.
 */
export function buildBehavioralSignals(
  input: BuildBehavioralSignalsInput
): HabitBehavioralSignals {
  const performedDateKeys = uniqueSortedDates(input.performedDateKeys)
  const performedSet = new Set(performedDateKeys)
  const referenceDate = input.referenceDate
  const frequency = input.intendedFrequency
  const { consistency } = input

  const gaps30d = computeGapsInWindow(performedDateKeys, referenceDate, 30)
  const daysSinceLastPerformed = consistency.daysSinceLastActive
  const longestGapDays30d = consistency.longestGapDays30d
  const recoveryPhase = resolveRecoveryPhase(daysSinceLastPerformed, longestGapDays30d)

  return {
    performedDateKeys,
    completionEvents: input.completionEvents ?? [],
    completionRate7d: consistency.attendanceRate7d,
    completionRate30d: consistency.attendanceRate30d,
    completionRate90d: consistency.attendanceRate90d,
    missedSessionCount7d: missedActiveDaysInWindow(performedSet, referenceDate, 7, frequency),
    missedSessionCount30d: missedActiveDaysInWindow(performedSet, referenceDate, 30, frequency),
    daysSinceLastPerformed,
    longestGapDays30d,
    recoveryPhase,
    longTermConsistencyScore: consistency.longTermConsistencyScore,
    frequencyAdherence: consistency.attendanceRate30d,
    interSessionGapVariance: normalizeGapVariance(gaps30d),
    weeklyVolumeVariance: weeklyVolumeVariance(performedSet, referenceDate),
    habitAgeDays: computeHabitAgeDays(input.habitCreatedAt, referenceDate),
    archetypeBehavioralMetrics: undefined,
  }
}

export function componentRawScores(signals: HabitBehavioralSignals): {
  longTermConsistency: number
  stability: number
  frequencyAdherence: number
  recovery: number
  recency: number
} {
  const longTermConsistency = clamp100(
    signals.longTermConsistencyScore * 0.6 + signals.completionRate90d * 100 * 0.4
  )
  const volatility =
    signals.interSessionGapVariance * 0.5 + signals.weeklyVolumeVariance * 0.5
  const stability = clamp100((1 - volatility) * 100)
  const frequencyAdherence = clamp100(signals.frequencyAdherence * 100)
  const recovery = recoveryPhaseScore(signals.recoveryPhase)
  const recency = recencyScore(signals.daysSinceLastPerformed)

  return {
    longTermConsistency,
    stability,
    frequencyAdherence,
    recovery,
    recency,
  }
}
