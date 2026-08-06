import type { LogDisplayRecord } from '@/lib/analytics/types'

export function getSessionDate(log: LogDisplayRecord): string {
  return log.date
}

/** Unique training dates sorted ascending. */
export function extractTrainingDates(logs: LogDisplayRecord[]): string[] {
  const dates = new Set<string>()
  for (const log of logs) {
    const date = getSessionDate(log)
    if (date) dates.add(date)
  }
  return Array.from(dates).sort((a, b) => a.localeCompare(b))
}

export function parseDate(value: string): Date {
  return new Date(`${value}T12:00:00.000Z`)
}

export function daysBetween(start: string, end: string): number {
  const diff = parseDate(end).getTime() - parseDate(start).getTime()
  return Math.floor(diff / 86_400_000)
}

export function subtractDays(date: string, days: number): string {
  const d = parseDate(date)
  d.setUTCDate(d.getUTCDate() - days)
  return d.toISOString().slice(0, 10)
}

export function startOfWeek(date: string): string {
  const d = parseDate(date)
  const day = d.getUTCDay()
  const diff = day === 0 ? 6 : day - 1
  d.setUTCDate(d.getUTCDate() - diff)
  return d.toISOString().slice(0, 10)
}

export function startOfMonth(date: string): string {
  const d = parseDate(date)
  d.setUTCDate(1)
  return d.toISOString().slice(0, 10)
}
