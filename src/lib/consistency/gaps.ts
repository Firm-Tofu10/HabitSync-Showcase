import { daysBetween, subtractDays } from '@/lib/human-performance/training-dates'

export function computeGapsBetweenDates(sortedDates: string[]): number[] {
  const gaps: number[] = []
  for (let index = 1; index < sortedDates.length; index += 1) {
    gaps.push(daysBetween(sortedDates[index - 1]!, sortedDates[index]!))
  }
  return gaps
}

export function computeGapsInWindow(
  activeDates: string[],
  referenceDate: string,
  windowDays: number
): number[] {
  const windowStart = subtractDays(referenceDate, windowDays - 1)
  const inWindow = activeDates.filter((date) => date >= windowStart && date <= referenceDate)
  return computeGapsBetweenDates(inWindow)
}

export function averageGapDays(activeDates: string[]): number | null {
  const gaps = computeGapsBetweenDates(activeDates)
  if (gaps.length === 0) {
    return null
  }
  return gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length
}

export function resolveLastActiveDate(
  activeDates: string[],
  referenceDate: string
): string | null {
  const onOrBefore = activeDates.filter((date) => date <= referenceDate)
  return onOrBefore.at(-1) ?? null
}

export function daysSinceLastActive(
  lastActiveDate: string | null,
  referenceDate: string
): number | null {
  if (lastActiveDate === null) {
    return null
  }
  return daysBetween(lastActiveDate, referenceDate)
}
