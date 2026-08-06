import type { ActivityArchetypeId } from '@/lib/archetypes/types'
import { shiftDateKey } from '@/lib/consistency'
import type { LogDisplayRecord } from '@/lib/analytics/types'
import {
  resolveCheckoffCompletionOutcome,
} from '@/lib/habits/checkoff-completion-outcome'
import { formatCheckoffTimelineOutcome } from '@/lib/presentation/checkoff-outcome-presentation'
import type { HabitRelationship } from '@/lib/habits/habit-relationship-types'
import type { StudySessionEntry } from '@/lib/learning/types'
import type { WaterIntakeEntry } from '@/lib/water-intake/types'
import type { SleepEntry } from '@/lib/sleep/types'

import { listEquivalentHabitIds } from './equivalent-habit-relationships'

export type RecentActivityItem = {
  date: string
  label: string
  detail?: string
  /** Presentation badge — e.g. estimated bootstrap rows. */
  badge?: string
  /** Canonical log id for row actions (delete). */
  logId?: string
}

export type RecentActivitySourceChip = {
  habitId: string
  label: string
  count: number
}

export type RecentActivityDateGroup = {
  dateKey: string
  label: string
  items: RecentActivityItem[]
  /** Equivalent-habit presentation — one chip per source habit on this date. */
  sourceChips?: RecentActivitySourceChip[]
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function formatShortDate(dateKey: string): string {
  const [, month, day] = dateKey.split('-')
  const monthIndex = Number(month) - 1
  return `${MONTHS[monthIndex] ?? month} ${Number(day)}`
}

export function formatActivityTimelineLabel(dateKey: string, currentHabitDay?: string): string {
  if (currentHabitDay) {
    if (dateKey === currentHabitDay) {
      return 'Today'
    }
    if (dateKey === shiftDateKey(currentHabitDay, -1)) {
      return 'Yesterday'
    }
  }

  return formatShortDate(dateKey)
}

export function groupRecentActivityByDate(
  items: RecentActivityItem[],
  currentHabitDay?: string
): RecentActivityDateGroup[] {
  const groups = new Map<string, RecentActivityItem[]>()

  for (const item of items) {
    const bucket = groups.get(item.date) ?? []
    bucket.push(item)
    groups.set(item.date, bucket)
  }

  return [...groups.entries()]
    .sort(([left], [right]) => right.localeCompare(left))
    .map(([dateKey, groupItems]) => ({
      dateKey,
      label: formatActivityTimelineLabel(dateKey, currentHabitDay),
      items: groupItems,
    }))
}

function takeRecent<T>(items: T[], limit = 5): T[] {
  return items.slice(0, limit)
}

function logRecencyKey(log: LogDisplayRecord): string {
  return log.performedAt || log.loggedAt || log.sessionTimestamp || ''
}

export function buildCheckoffRecentActivity(logs: LogDisplayRecord[]): RecentActivityItem[] {
  return takeRecent(
    [...logs].sort((left, right) => {
      const byDate = right.date.localeCompare(left.date)
      if (byDate !== 0) {
        return byDate
      }
      return logRecencyKey(right).localeCompare(logRecencyKey(left))
    })
  ).map((log) => ({
    date: log.date,
    label: formatShortDate(log.date),
    detail: formatCheckoffTimelineOutcome(resolveCheckoffCompletionOutcome(log.metadata)),
    logId: log.logId,
  }))
}

/** Short chip label for equivalent-habit timeline rows. */
export function resolveEquivalentActivityChipLabel(habitName: string): string {
  const normalized = habitName.trim().toLowerCase()
  if (normalized.includes('podcast')) {
    return 'Podcast'
  }
  if (normalized.includes('reading') || normalized.includes('audiobook')) {
    return 'Audiobook'
  }

  const primary = habitName.split('/')[0]?.trim()
  return primary || habitName
}

export type BuildEquivalentRecentActivityTimelineInput = {
  habitId: string
  relationships: readonly HabitRelationship[]
  logsByHabitId: ReadonlyMap<string, readonly LogDisplayRecord[]>
  habitNameById: ReadonlyMap<string, string>
  limit?: number
}

/**
 * Merges checkoff activity from equivalent habits for overview presentation.
 * Does not modify logs — each row references the source habit that owns the log.
 */
export function buildEquivalentRecentActivityTimeline(
  input: BuildEquivalentRecentActivityTimelineInput
): Array<{ dateKey: string; sourceChips: RecentActivitySourceChip[] }> {
  const equivalentHabitIds = listEquivalentHabitIds(input.habitId, input.relationships)
  const seenLogIds = new Set<string>()
  const countsByDate = new Map<string, Map<string, { label: string; count: number }>>()

  for (const habitId of equivalentHabitIds) {
    const logs = input.logsByHabitId.get(habitId) ?? []
    const habitName = input.habitNameById.get(habitId) ?? habitId
    const chipLabel = resolveEquivalentActivityChipLabel(habitName)

    for (const log of logs) {
      if (seenLogIds.has(log.logId)) {
        continue
      }
      seenLogIds.add(log.logId)

      const dateCounts = countsByDate.get(log.date) ?? new Map()
      const existing = dateCounts.get(habitId)
      if (existing) {
        existing.count += 1
      } else {
        dateCounts.set(habitId, { label: chipLabel, count: 1 })
      }
      countsByDate.set(log.date, dateCounts)
    }
  }

  const limit = input.limit ?? 5

  return [...countsByDate.entries()]
    .sort(([left], [right]) => right.localeCompare(left))
    .slice(0, limit)
    .map(([dateKey, habitCounts]) => ({
      dateKey,
      sourceChips: [...habitCounts.entries()]
        .map(([habitId, chip]) => ({
          habitId,
          label: chip.label,
          count: chip.count,
        }))
        .sort((left, right) => left.label.localeCompare(right.label)),
    }))
}

/**
 * Equivalent-habit Recent Activity as deletable log rows (source label + outcome).
 */
export function buildEquivalentRecentActivityItems(
  input: BuildEquivalentRecentActivityTimelineInput
): RecentActivityItem[] {
  const equivalentHabitIds = listEquivalentHabitIds(input.habitId, input.relationships)
  const seenLogIds = new Set<string>()
  const rows: Array<{ log: LogDisplayRecord; chipLabel: string }> = []

  for (const habitId of equivalentHabitIds) {
    const logs = input.logsByHabitId.get(habitId) ?? []
    const habitName = input.habitNameById.get(habitId) ?? habitId
    const chipLabel = resolveEquivalentActivityChipLabel(habitName)

    for (const log of logs) {
      if (seenLogIds.has(log.logId)) {
        continue
      }
      seenLogIds.add(log.logId)
      rows.push({ log, chipLabel })
    }
  }

  const limit = input.limit ?? 5

  return takeRecent(
    rows.sort((left, right) => {
      const byDate = right.log.date.localeCompare(left.log.date)
      if (byDate !== 0) {
        return byDate
      }
      return logRecencyKey(right.log).localeCompare(logRecencyKey(left.log))
    }),
    limit
  ).map(({ log, chipLabel }) => ({
    date: log.date,
    label: formatShortDate(log.date),
    detail: `${chipLabel} · ${formatCheckoffTimelineOutcome(resolveCheckoffCompletionOutcome(log.metadata))}`,
    logId: log.logId,
  }))
}

export function buildEquivalentRecentActivityDateGroups(
  input: BuildEquivalentRecentActivityTimelineInput & { currentHabitDay?: string }
): RecentActivityDateGroup[] {
  return groupRecentActivityByDate(
    buildEquivalentRecentActivityItems(input),
    input.currentHabitDay
  )
}

export function buildLearningRecentActivity(sessions: StudySessionEntry[]): RecentActivityItem[] {
  return takeRecent(
    [...sessions].sort((a, b) => b.date.localeCompare(a.date))
  ).map((session) => ({
    date: session.date,
    label: formatShortDate(session.date),
    detail: [
      session.durationMinutes ? `${session.durationMinutes} min` : null,
      session.topic?.trim() || null,
      session.progressAmount ? `${session.progressAmount} ${session.progressUnit ?? ''}`.trim() : null,
    ]
      .filter(Boolean)
      .join(' · ') || 'Study session',
    logId: session.logId,
  }))
}

export function buildWaterRecentActivity(entries: WaterIntakeEntry[]): RecentActivityItem[] {
  return takeRecent(
    [...entries].sort((left, right) => {
      const byDate = right.date.localeCompare(left.date)
      if (byDate !== 0) {
        return byDate
      }
      return (right.performedAt || '').localeCompare(left.performedAt || '')
    })
  ).map((entry) => ({
    date: entry.date,
    label: formatShortDate(entry.date),
    detail: `${entry.amountOz} oz`,
    logId: entry.logId,
  }))
}

export function buildSleepRecentActivity(entries: SleepEntry[]): RecentActivityItem[] {
  return takeRecent(entries).map((entry) => ({
    date: entry.date,
    label: formatShortDate(entry.date),
    detail: `${entry.durationHours}h`,
    badge: entry.confidence === 'estimated' ? 'Estimated' : undefined,
    logId: entry.logId,
  }))
}

export function buildAimRecentActivity(logs: LogDisplayRecord[]): RecentActivityItem[] {
  return takeRecent(
    [...logs].sort((a, b) => b.date.localeCompare(a.date))
  ).map((log) => ({
    date: log.date,
    label: formatShortDate(log.date),
    detail: log.scenarioName?.trim() || 'Training session',
    logId: log.logId,
  }))
}

export function buildRecentActivityForArchetype(input: {
  archetypeId: ActivityArchetypeId
  logs?: LogDisplayRecord[]
  sessions?: StudySessionEntry[]
  waterEntries?: WaterIntakeEntry[]
  sleepEntries?: SleepEntry[]
}): RecentActivityItem[] {
  switch (input.archetypeId) {
    case 'learning':
      return input.sessions ? buildLearningRecentActivity(input.sessions) : []
    case 'water_intake':
      return input.waterEntries ? buildWaterRecentActivity(input.waterEntries) : []
    case 'sleep':
      return input.sleepEntries ? buildSleepRecentActivity(input.sleepEntries) : []
    case 'aim_training':
      return input.logs ? buildAimRecentActivity(input.logs) : []
    case 'custom':
    default:
      return input.logs ? buildCheckoffRecentActivity(input.logs) : []
  }
}
