import type { SupabaseClient } from '@supabase/supabase-js'

import { findAlphaPortfolioHabitSpecByName, normalizeAlphaPortfolioName } from './alpha-portfolio-config'
import type { Database } from '@/lib/database.types'
import { LEARNING_LOG_SOURCE } from '@/lib/learning/constants'

export type HistoricalMigrationDisposition =
  | 'migrated_correctly'
  | 'fresh_start_intentional'
  | 'building_history'
  | 'split_completed'
  | 'unknown_requires_review'

export type HistoricalHabitMigrationRecord = {
  habitName: string
  disposition: HistoricalMigrationDisposition
  logCount: number
  firstLogDate: string | null
  lastLogDate: string | null
  legacySource: string | null
  summary: string
  /** Dashboard trust note — presentation only. */
  trustNote: string | null
}

/** Matches only when topic metadata deterministically identifies Boot.dev. */
export function isDeterministicBootDevTopic(topic: string | null | undefined): boolean {
  const trimmed = topic?.trim()
  if (!trimmed) {
    return false
  }

  const normalized = trimmed.toLowerCase()
  return normalized.includes('boot.dev') || normalized.startsWith('boot.dev')
}

export function filterDeterministicBootDevLogIds(
  rows: readonly { id: string; topic: string | null }[]
): string[] {
  return rows.filter((row) => isDeterministicBootDevTopic(row.topic)).map((row) => row.id)
}

export type LearningLogMigrationInput = {
  userId: string
  sourceHabitId: string
  targetHabitId: string
  logIds: readonly string[]
}

export type LearningLogMigrationResult = {
  migratedLogCount: number
  remappedEntryCount: number
  logIds: string[]
}

/**
 * Move learning logs to a target habit and remap log_entries to the target habit's metrics by name.
 * Only use when historical ownership is deterministically identifiable.
 */
export async function migrateLearningLogsById(
  supabase: SupabaseClient<Database>,
  input: LearningLogMigrationInput
): Promise<LearningLogMigrationResult> {
  if (input.logIds.length === 0) {
    return { migratedLogCount: 0, remappedEntryCount: 0, logIds: [] }
  }

  const { data: sourceLogs, error: sourceError } = await supabase
    .from('logs')
    .select('id')
    .eq('user_id', input.userId)
    .eq('habit_id', input.sourceHabitId)
    .in('id', [...input.logIds])

  if (sourceError) {
    throw new Error(`Failed to verify source logs: ${sourceError.message}`)
  }

  const verifiedLogIds = (sourceLogs ?? []).map((row) => row.id)
  if (verifiedLogIds.length === 0) {
    return { migratedLogCount: 0, remappedEntryCount: 0, logIds: [] }
  }

  const [{ data: sourceMetrics }, { data: targetMetrics }] = await Promise.all([
    supabase.from('metrics').select('id, name').eq('habit_id', input.sourceHabitId),
    supabase.from('metrics').select('id, name').eq('habit_id', input.targetHabitId),
  ])

  const targetMetricByName = new Map((targetMetrics ?? []).map((metric) => [metric.name, metric.id]))
  const metricIdMap = new Map<string, string>()

  for (const sourceMetric of sourceMetrics ?? []) {
    const targetMetricId = targetMetricByName.get(sourceMetric.name)
    if (targetMetricId) {
      metricIdMap.set(sourceMetric.id, targetMetricId)
    }
  }

  const { data: entries, error: entriesError } = await supabase
    .from('log_entries')
    .select('id, metric_id')
    .in('log_id', verifiedLogIds)

  if (entriesError) {
    throw new Error(`Failed to load log entries: ${entriesError.message}`)
  }

  let remappedEntryCount = 0

  for (const entry of entries ?? []) {
    if (!entry.metric_id) {
      continue
    }

    const targetMetricId = metricIdMap.get(entry.metric_id)
    if (!targetMetricId || targetMetricId === entry.metric_id) {
      continue
    }

    const { error: remapError } = await supabase
      .from('log_entries')
      .update({ metric_id: targetMetricId })
      .eq('id', entry.id)

    if (remapError) {
      throw new Error(`Failed to remap log entry ${entry.id}: ${remapError.message}`)
    }

    remappedEntryCount += 1
  }

  const { error: moveError } = await supabase
    .from('logs')
    .update({ habit_id: input.targetHabitId })
    .eq('user_id', input.userId)
    .eq('habit_id', input.sourceHabitId)
    .in('id', verifiedLogIds)

  if (moveError) {
    throw new Error(`Failed to move logs: ${moveError.message}`)
  }

  return {
    migratedLogCount: verifiedLogIds.length,
    remappedEntryCount,
    logIds: verifiedLogIds,
  }
}

export type BootDevSessionSplitInput = {
  userId: string
  sourceHabitId: string
  targetHabitId: string
}

export async function migrateDeterministicBootDevSessions(
  supabase: SupabaseClient<Database>,
  input: BootDevSessionSplitInput
): Promise<LearningLogMigrationResult> {
  const { data, error } = await supabase
    .from('logs')
    .select('id, metadata')
    .eq('user_id', input.userId)
    .eq('habit_id', input.sourceHabitId)
    .eq('source', LEARNING_LOG_SOURCE)

  if (error) {
    throw new Error(`Failed to load learning logs: ${error.message}`)
  }

  const candidateRows = (data ?? []).map((row) => {
    const metadata =
      row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
        ? (row.metadata as Record<string, unknown>)
        : null

    return {
      id: row.id,
      topic: typeof metadata?.topic === 'string' ? metadata.topic : null,
    }
  })

  const logIds = filterDeterministicBootDevLogIds(candidateRows)

  return migrateLearningLogsById(supabase, {
    userId: input.userId,
    sourceHabitId: input.sourceHabitId,
    targetHabitId: input.targetHabitId,
    logIds,
  })
}

/**
 * Post–Boot.dev-split portfolio records. Update after future deterministic migrations.
 */
export const HISTORICAL_HABIT_MIGRATION_RECORDS: readonly HistoricalHabitMigrationRecord[] = [
  {
    habitName: 'Boot.dev',
    disposition: 'split_completed',
    logCount: 11,
    firstLogDate: '2026-07-01',
    lastLogDate: '2026-07-10',
    legacySource: 'HabitSync Development (formerly Cybersecurity Development)',
    summary:
      'Eleven Boot.dev-tagged sessions migrated from HabitSync Development on 2026-07-12.',
    trustNote: null,
  },
  {
    habitName: 'HabitSync Development',
    disposition: 'split_completed',
    logCount: 18,
    firstLogDate: '2026-06-30',
    lastLogDate: '2026-07-11',
    legacySource: 'Cybersecurity Development (renamed)',
    summary:
      'Renamed from Cybersecurity Development. Boot.dev sessions split out; project-development history retained.',
    trustNote: null,
  },
  {
    habitName: 'TraderForge',
    disposition: 'fresh_start_intentional',
    logCount: 0,
    firstLogDate: null,
    lastLogDate: null,
    legacySource: null,
    summary: 'Fresh start — no historical logs to migrate.',
    trustNote: null,
  },
  {
    habitName: 'KeyPass',
    disposition: 'fresh_start_intentional',
    logCount: 0,
    firstLogDate: null,
    lastLogDate: null,
    legacySource: null,
    summary: 'Fresh start — no historical logs to migrate.',
    trustNote: null,
  },
  {
    habitName: 'Cybersecurity Documentation',
    disposition: 'building_history',
    logCount: 0,
    firstLogDate: null,
    lastLogDate: null,
    legacySource: 'Security Reading / Documentation (legacy alias only)',
    summary: 'No deterministic historical ownership found — building history from first log.',
    trustNote: null,
  },
  {
    habitName: 'SQL Practice',
    disposition: 'fresh_start_intentional',
    logCount: 0,
    firstLogDate: null,
    lastLogDate: null,
    legacySource: 'SQL (legacy alias only)',
    summary: 'Placeholder habit — intentional fresh start when SQL practice begins.',
    trustNote: null,
  },
  {
    habitName: 'Water Intake',
    disposition: 'migrated_correctly',
    logCount: 53,
    firstLogDate: '2026-06-12',
    lastLogDate: '2026-07-11',
    legacySource: 'Water (renamed)',
    summary: 'Renamed from Water; full hydration history retained.',
    trustNote: null,
  },
  {
    habitName: 'Aim Training',
    disposition: 'migrated_correctly',
    logCount: 1027,
    firstLogDate: '2026-04-03',
    lastLogDate: '2026-07-11',
    legacySource: null,
    summary: 'Pre-Alpha habit; full KovaaKs history intact.',
    trustNote: null,
  },
  {
    habitName: 'Gym',
    disposition: 'building_history',
    logCount: 0,
    firstLogDate: null,
    lastLogDate: null,
    legacySource: null,
    summary: 'Building history — no logs yet.',
    trustNote: null,
  },
  {
    habitName: 'Rock Climbing',
    disposition: 'building_history',
    logCount: 0,
    firstLogDate: null,
    lastLogDate: null,
    legacySource: null,
    summary: 'Building history — no logs yet.',
    trustNote: null,
  },
  {
    habitName: 'Reading / Audiobooks',
    disposition: 'building_history',
    logCount: 0,
    firstLogDate: null,
    lastLogDate: null,
    legacySource: null,
    summary: 'Building history — no logs yet.',
    trustNote: null,
  },
  {
    habitName: 'Podcasts',
    disposition: 'building_history',
    logCount: 0,
    firstLogDate: null,
    lastLogDate: null,
    legacySource: null,
    summary: 'Building history — no logs yet.',
    trustNote: null,
  },
  {
    habitName: 'Sleep',
    disposition: 'building_history',
    logCount: 0,
    firstLogDate: null,
    lastLogDate: null,
    legacySource: null,
    summary: 'Building history — no logs yet.',
    trustNote: null,
  },
  {
    habitName: 'Pack Lunch',
    disposition: 'building_history',
    logCount: 0,
    firstLogDate: null,
    lastLogDate: null,
    legacySource: null,
    summary: 'Building history — no logs yet.',
    trustNote: null,
  },
  {
    habitName: 'On Time to Work',
    disposition: 'building_history',
    logCount: 0,
    firstLogDate: null,
    lastLogDate: null,
    legacySource: null,
    summary: 'Building history — no logs yet.',
    trustNote: null,
  },
] as const

const RECORDS_BY_NAME = new Map(
  HISTORICAL_HABIT_MIGRATION_RECORDS.map((entry) => [
    normalizeAlphaPortfolioName(entry.habitName),
    entry,
  ])
)

export function getHistoricalHabitMigrationRecord(
  habitName: string
): HistoricalHabitMigrationRecord | null {
  const direct = RECORDS_BY_NAME.get(normalizeAlphaPortfolioName(habitName))
  if (direct) {
    return direct
  }

  const spec = findAlphaPortfolioHabitSpecByName(habitName)
  if (spec) {
    return RECORDS_BY_NAME.get(normalizeAlphaPortfolioName(spec.name)) ?? null
  }

  return null
}

export function isHabitBuildingHistoryRecord(
  record: HistoricalHabitMigrationRecord | null
): boolean {
  if (!record) {
    return false
  }
  return record.logCount === 0
}

/** User-facing label for habits still accumulating their first meaningful history. */
export const DASHBOARD_BUILDING_HISTORY_LABEL = 'Building History'

export const DASHBOARD_BUILDING_HISTORY_TRUST_NOTE =
  'Building History — not enough logs yet to show health for this habit.'
