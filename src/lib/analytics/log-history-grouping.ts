import type { LogDisplayRecord } from './types'
import { formatLogDisplayTimestamp } from './log-display'

export type SessionHistoryDayGroup = {
  dayKey: string
  label: string
  sessionCount: number
  sessions: LogDisplayRecord[]
}

export type SessionHistoryMonthGroup = {
  monthKey: string
  label: string
  sessionCount: number
  days: SessionHistoryDayGroup[]
}

export type SessionHistoryScenarioGroup = {
  groupKey: string
  scenarioId: string | null
  scenarioName: string
  sessionCount: number
  lastPlayedLabel: string
  lastPlayedSortKey: number
  months: SessionHistoryMonthGroup[]
}

/** Stable sort key for ordering sessions (newest performed activity first). */
export function getSessionSortKey(log: LogDisplayRecord): number {
  return new Date(log.performedAt).getTime()
}

/** Calendar month bucket (`YYYY-MM`) from performed date. */
export function getSessionMonthKey(log: LogDisplayRecord): string {
  return log.date.slice(0, 7)
}

/** Calendar day bucket (`YYYY-MM-DD`) from performed date. */
export function getSessionDayKey(log: LogDisplayRecord): string {
  return log.date
}

export function formatSessionMonthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-')
  const date = new Date(Number(year), Number(month) - 1, 1)

  return date.toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  })
}

export function formatSessionDayLabel(dayKey: string): string {
  const [year, month, day] = dayKey.split('-')
  const date = new Date(Number(year), Number(month) - 1, Number(day))

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function formatLastPlayedLabel(log: LogDisplayRecord): string {
  return formatLogDisplayTimestamp(log)
}

export function getScenarioGroupKey(log: LogDisplayRecord): string {
  if (log.scenarioId) {
    return log.scenarioId
  }

  return `name:${log.scenarioName ?? 'unknown'}`
}

function sortSessionsNewestFirst(sessions: LogDisplayRecord[]): LogDisplayRecord[] {
  return [...sessions].sort((a, b) => {
    const sortCompare = getSessionSortKey(b) - getSessionSortKey(a)
    if (sortCompare !== 0) {
      return sortCompare
    }

    return b.logId.localeCompare(a.logId)
  })
}

/**
 * Build Scenario → Month → Day → Session hierarchy for Session History.
 */
export function groupLogsIntoScenarioHierarchy(
  logs: LogDisplayRecord[]
): SessionHistoryScenarioGroup[] {
  const scenarios = new Map<
    string,
    {
      scenarioId: string | null
      scenarioName: string
      sessions: LogDisplayRecord[]
    }
  >()

  for (const log of logs) {
    const groupKey = getScenarioGroupKey(log)
    const existing = scenarios.get(groupKey)

    if (existing) {
      existing.sessions.push(log)
      continue
    }

    scenarios.set(groupKey, {
      scenarioId: log.scenarioId,
      scenarioName: log.scenarioName ?? 'Unlisted drill',
      sessions: [log],
    })
  }

  const groups: SessionHistoryScenarioGroup[] = []

  for (const [groupKey, scenario] of scenarios.entries()) {
    const monthsMap = new Map<string, Map<string, LogDisplayRecord[]>>()

    for (const session of scenario.sessions) {
      const monthKey = getSessionMonthKey(session)
      const dayKey = getSessionDayKey(session)

      if (!monthsMap.has(monthKey)) {
        monthsMap.set(monthKey, new Map())
      }

      const daysMap = monthsMap.get(monthKey)!
      const daySessions = daysMap.get(dayKey) ?? []
      daySessions.push(session)
      daysMap.set(dayKey, daySessions)
    }

    const months: SessionHistoryMonthGroup[] = [...monthsMap.entries()]
      .sort(([monthA], [monthB]) => monthB.localeCompare(monthA))
      .map(([monthKey, daysMap]) => {
        const days: SessionHistoryDayGroup[] = [...daysMap.entries()]
          .sort(([dayA], [dayB]) => dayB.localeCompare(dayA))
          .map(([dayKey, daySessions]) => ({
            dayKey,
            label: formatSessionDayLabel(dayKey),
            sessionCount: daySessions.length,
            sessions: sortSessionsNewestFirst(daySessions),
          }))

        return {
          monthKey,
          label: formatSessionMonthLabel(monthKey),
          sessionCount: days.reduce((sum, day) => sum + day.sessionCount, 0),
          days,
        }
      })

    const sortedSessions = sortSessionsNewestFirst(scenario.sessions)
    const lastSession = sortedSessions[0]

    groups.push({
      groupKey,
      scenarioId: scenario.scenarioId,
      scenarioName: scenario.scenarioName,
      sessionCount: scenario.sessions.length,
      lastPlayedLabel: lastSession ? formatLastPlayedLabel(lastSession) : '—',
      lastPlayedSortKey: lastSession ? getSessionSortKey(lastSession) : 0,
      months,
    })
  }

  return groups.sort((a, b) => {
    const lastPlayedCompare = b.lastPlayedSortKey - a.lastPlayedSortKey
    if (lastPlayedCompare !== 0) {
      return lastPlayedCompare
    }

    return a.scenarioName.localeCompare(b.scenarioName)
  })
}
