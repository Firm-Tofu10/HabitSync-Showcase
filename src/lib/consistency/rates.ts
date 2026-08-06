import { subtractDays } from '@/lib/human-performance/training-dates'

import {
  LONG_TERM_CONSISTENCY_WEIGHTS,
  type FrequencySpec,
} from './types'

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value))
}

function clamp100(value: number): number {
  return Math.round(Math.max(0, Math.min(100, value)))
}

export function uniqueSortedDates(dates: string[]): string[] {
  return Array.from(new Set(dates.filter(Boolean))).sort((a, b) => a.localeCompare(b))
}

export function listWindowDates(referenceDate: string, windowDays: number): string[] {
  const dates: string[] = []
  for (let index = 0; index < windowDays; index += 1) {
    dates.push(subtractDays(referenceDate, index))
  }
  return dates
}

export function expectedActiveDays(windowDays: number, frequency: FrequencySpec): number {
  return Math.max(1, (windowDays * frequency.daysPerWeek) / 7)
}

export function countActiveInWindow(
  activeSet: Set<string>,
  referenceDate: string,
  windowDays: number
): number {
  return listWindowDates(referenceDate, windowDays).filter((date) => activeSet.has(date)).length
}

export function attendanceRate(
  activeSet: Set<string>,
  referenceDate: string,
  windowDays: number,
  frequency: FrequencySpec
): number {
  const performed = countActiveInWindow(activeSet, referenceDate, windowDays)
  const expected = expectedActiveDays(windowDays, frequency)
  return clamp01(performed / expected)
}

export function computeLongTermConsistencyScore(
  attendanceRate7d: number,
  attendanceRate30d: number,
  attendanceRate90d: number
): number {
  return clamp100(
    attendanceRate7d * 100 * LONG_TERM_CONSISTENCY_WEIGHTS.rate7d +
      attendanceRate30d * 100 * LONG_TERM_CONSISTENCY_WEIGHTS.rate30d +
      attendanceRate90d * 100 * LONG_TERM_CONSISTENCY_WEIGHTS.rate90d
  )
}

export function missedActiveDaysInWindow(
  activeSet: Set<string>,
  referenceDate: string,
  windowDays: number,
  frequency: FrequencySpec
): number {
  const expected = expectedActiveDays(windowDays, frequency)
  const performed = countActiveInWindow(activeSet, referenceDate, windowDays)
  return Math.max(0, Math.round(expected - performed))
}
