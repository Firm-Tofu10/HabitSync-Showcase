import { computeConsistencyStreak, getCalendarWeekRange } from '@/lib/consistency'

import type { StudySessionEntry } from './types'

export function listRecentDates(referenceDate: string, dayCount: number): string[] {
  const dates: string[] = []
  for (let index = 0; index < dayCount; index += 1) {
    const date = new Date(`${referenceDate}T12:00:00Z`)
    date.setUTCDate(date.getUTCDate() - index)
    dates.push(date.toISOString().split('T')[0])
  }
  return dates
}

export function buildDailyStudyMinutes(sessions: StudySessionEntry[]): Record<string, number> {
  const totals: Record<string, number> = {}
  for (const session of sessions) {
    totals[session.date] = (totals[session.date] ?? 0) + session.durationMinutes
  }
  return totals
}

export function getDailyStudyMinutes(
  dailyTotals: Record<string, number>,
  date: string
): number {
  return dailyTotals[date] ?? 0
}

export function countSessionsOnDate(sessions: StudySessionEntry[], date: string): number {
  return sessions.filter((session) => session.date === date).length
}

/**
 * THE single definition of an "active study day" for the learning archetype.
 *
 * A day is active when it has any recorded study minutes (> 0). The study-day
 * streak, weekly study-days counter, longest streak, and consistency calendar
 * all derive their active days from this list so they can never disagree.
 *
 * Returns unique dates sorted ascending.
 */
export function getActiveStudyDates(sessions: StudySessionEntry[]): string[] {
  const daily = buildDailyStudyMinutes(sessions)
  return Object.keys(daily)
    .filter((date) => daily[date] > 0)
    .sort((a, b) => a.localeCompare(b))
}

export function sumWeeklyStudyMinutes(
  sessions: StudySessionEntry[],
  referenceDate: string
): number {
  const { weekStart, weekEnd } = getCalendarWeekRange(referenceDate)
  return sessions
    .filter((session) => session.date >= weekStart && session.date <= weekEnd)
    .reduce((sum, session) => sum + session.durationMinutes, 0)
}

export function countStudyDays(
  sessions: StudySessionEntry[],
  referenceDate: string,
  windowDays = 7
): number {
  const activeDates = new Set(getActiveStudyDates(sessions))
  if (windowDays === 7) {
    const { weekStart, weekEnd } = getCalendarWeekRange(referenceDate)
    return [...activeDates].filter((date) => date >= weekStart && date <= weekEnd).length
  }
  return listRecentDates(referenceDate, windowDays).filter((date) =>
    activeDates.has(date)
  ).length
}

/**
 * Consecutive study-day streak. Uses the shared consistency engine over the
 * single active-study-day definition, so it always matches the consistency
 * calendar and does not reset to zero when today has no session yet.
 */
export function computeStudyDayStreak(
  sessions: StudySessionEntry[],
  referenceDate: string
): number {
  return computeConsistencyStreak(getActiveStudyDates(sessions), { referenceDate })
}

export function computeLessonCompletionRate(sessions: StudySessionEntry[]): number {
  if (sessions.length === 0) {
    return 0
  }
  const lessons = sessions.filter((session) => session.lessonCompleted).length
  return Math.round((lessons / sessions.length) * 100)
}

export function countProjectsCompleted(
  sessions: StudySessionEntry[],
  referenceDate: string,
  windowDays = 7
): number {
  if (windowDays === 7) {
    const { weekStart, weekEnd } = getCalendarWeekRange(referenceDate)
    return sessions.filter(
      (session) =>
        session.date >= weekStart && session.date <= weekEnd && session.projectWork
    ).length
  }
  const dates = new Set(listRecentDates(referenceDate, windowDays))
  return sessions.filter(
    (session) => dates.has(session.date) && session.projectWork
  ).length
}

function calendarWeekDayCount(referenceDate: string): number {
  const { weekStart, weekEnd } = getCalendarWeekRange(referenceDate)
  let count = 0
  for (const date of listRecentDates(referenceDate, 7)) {
    if (date >= weekStart && date <= weekEnd) {
      count += 1
    }
  }
  return Math.max(1, count)
}

export function computeConsistencyScore(
  sessions: StudySessionEntry[],
  referenceDate: string,
  windowDays = 7
): number {
  const studyDays = countStudyDays(sessions, referenceDate, windowDays)
  const divisor = windowDays === 7 ? calendarWeekDayCount(referenceDate) : windowDays
  return Math.round((studyDays / divisor) * 100)
}

export function daysSinceLastStudy(
  sessions: StudySessionEntry[],
  referenceDate: string
): number | null {
  if (sessions.length === 0) {
    return null
  }
  const sortedDates = [...new Set(sessions.map((session) => session.date))].sort().reverse()
  const lastDate = sortedDates[0]
  if (!lastDate || lastDate === referenceDate) {
    return 0
  }
  const ref = new Date(`${referenceDate}T12:00:00Z`)
  const last = new Date(`${lastDate}T12:00:00Z`)
  return Math.round((ref.getTime() - last.getTime()) / (1000 * 60 * 60 * 24))
}

export function computeWeeklyTrendDirection(
  sessions: StudySessionEntry[],
  referenceDate: string
): 'up' | 'flat' | 'down' {
  const { weekStart, weekEnd } = getCalendarWeekRange(referenceDate)
  const weekSessions = sessions.filter(
    (session) => session.date >= weekStart && session.date <= weekEnd
  )
  const weekDates = listRecentDates(referenceDate, 7).filter(
    (date) => date >= weekStart && date <= weekEnd
  )
  const midpoint = Math.ceil(weekDates.length / 2)
  const firstHalfDates = new Set(weekDates.slice(midpoint))
  const secondHalfDates = new Set(weekDates.slice(0, midpoint))

  const firstHalf = weekSessions
    .filter((session) => firstHalfDates.has(session.date))
    .reduce((sum, session) => sum + session.durationMinutes, 0)
  const secondHalf = weekSessions
    .filter((session) => secondHalfDates.has(session.date))
    .reduce((sum, session) => sum + session.durationMinutes, 0)

  if (secondHalf > firstHalf * 1.15) {
    return 'up'
  }
  if (secondHalf < firstHalf * 0.85) {
    return 'down'
  }
  return 'flat'
}
