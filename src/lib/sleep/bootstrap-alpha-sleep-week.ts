import type { SupabaseClient } from '@supabase/supabase-js'

import {
  buildAlphaPortfolioArchetypeConfig,
  normalizeAlphaPortfolioName,
} from '@/lib/alpha/alpha-portfolio-config'
import { buildArchetypeConfiguration } from '@/lib/archetypes/configuration'
import { seedMissingMetricsForHabit } from '@/lib/archetypes/habit-creation'
import type { Database } from '@/lib/database.types'
import { getCalendarWeekRange } from '@/lib/consistency/calendar-week'
import type { UserTimeSettings } from '@/lib/logs'

import {
  SLEEP_CONFIDENCE_VALUES,
  SLEEP_INITIALIZATION_SOURCES,
} from './constants'
import { fetchSleepEntries, resolveSleepDurationMetricId, writeSleepLog } from './logging'

export const ALPHA_BOOTSTRAP_SLEEP_HOURS = 7.5

export type BootstrapAlphaSleepWeekInput = {
  supabase: SupabaseClient<Database>
  userId: string
  habitId: string
  sleepDurationMetricId: string
  referenceDate: string
  timeSettings?: UserTimeSettings
  dryRun?: boolean
}

export type BootstrapAlphaSleepWeekResult = {
  referenceDate: string
  weekStart: string
  weekEnd: string
  candidateDates: string[]
  skippedDates: string[]
  insertedDates: string[]
}

function enumerateDateKeys(startDate: string, endDate: string): string[] {
  const dates: string[] = []
  const cursor = new Date(`${startDate}T12:00:00.000Z`)

  while (true) {
    const dateKey = cursor.toISOString().slice(0, 10)
    dates.push(dateKey)
    if (dateKey >= endDate) {
      break
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }

  return dates
}

export async function bootstrapAlphaSleepWeek(
  input: BootstrapAlphaSleepWeekInput
): Promise<BootstrapAlphaSleepWeekResult> {
  const { weekStart, weekEnd } = getCalendarWeekRange(input.referenceDate)
  const candidateDates = enumerateDateKeys(weekStart, weekEnd)

  const existingEntries = await fetchSleepEntries(input.supabase, input.habitId)
  const existingDates = new Set(existingEntries.map((entry) => entry.date))

  const skippedDates: string[] = []
  const insertedDates: string[] = []

  for (const performedDate of candidateDates) {
    if (existingDates.has(performedDate)) {
      skippedDates.push(performedDate)
      continue
    }

    if (!input.dryRun) {
      await writeSleepLog(input.supabase, {
        userId: input.userId,
        habitId: input.habitId,
        durationHours: ALPHA_BOOTSTRAP_SLEEP_HOURS,
        sleepDurationMetricId: input.sleepDurationMetricId,
        performedDate,
        calendarTodayDateKey: input.referenceDate,
        timeSettings: input.timeSettings,
        confidence: SLEEP_CONFIDENCE_VALUES.ESTIMATED,
        initializationSource: SLEEP_INITIALIZATION_SOURCES.ALPHA_BOOTSTRAP,
      })
    }

    insertedDates.push(performedDate)
  }

  return {
    referenceDate: input.referenceDate,
    weekStart,
    weekEnd,
    candidateDates,
    skippedDates,
    insertedDates,
  }
}

export type EnsureSleepHabitReadyResult = {
  habitId: string
  sleepDurationMetricId: string
  archetypeUpdated: boolean
  metricsSeeded: string[]
}

async function seedMissingSleepMetrics(
  supabase: SupabaseClient<Database>,
  habitId: string
): Promise<string[]> {
  return seedMissingMetricsForHabit(supabase, habitId, 'sleep')
}

/**
 * Migrates the alpha Sleep habit to the sleep archetype and seeds duration metrics
 * before bootstrap can write logs.
 */
export async function ensureSleepHabitReadyForBootstrap(
  supabase: SupabaseClient<Database>,
  userId: string,
  options: { dryRun?: boolean } = {}
): Promise<EnsureSleepHabitReadyResult | null> {
  const { data: habits, error } = await supabase
    .from('habits')
    .select('id, name, activity_archetype_id, archetype_config')
    .eq('user_id', userId)
    .eq('is_active', true)

  if (error) {
    throw new Error(`Failed to load habits: ${error.message}`)
  }

  const sleepHabit = (habits ?? []).find(
    (habit) => normalizeAlphaPortfolioName(habit.name) === normalizeAlphaPortfolioName('Sleep')
  )

  if (!sleepHabit) {
    return null
  }

  let archetypeUpdated = false
  let metricsSeeded: string[] = []

  const needsArchetypeUpdate = sleepHabit.activity_archetype_id !== 'sleep'

  if (!options.dryRun) {
    if (needsArchetypeUpdate) {
      const portfolioConfig = buildAlphaPortfolioArchetypeConfig('sleep', 'daily')
      const nextConfig = {
        ...(typeof sleepHabit.archetype_config === 'object' && sleepHabit.archetype_config
          ? sleepHabit.archetype_config
          : {}),
        ...portfolioConfig,
      } as Database['public']['Tables']['habits']['Row']['archetype_config']

      const { error: updateError } = await supabase
        .from('habits')
        .update({
          activity_archetype_id: 'sleep',
          archetype_config: nextConfig,
        })
        .eq('id', sleepHabit.id)
        .eq('user_id', userId)

      if (updateError) {
        throw new Error(`Failed to migrate Sleep habit to sleep archetype: ${updateError.message}`)
      }

      archetypeUpdated = true
    }

    metricsSeeded = await seedMissingSleepMetrics(supabase, sleepHabit.id)
  } else {
    const { data: metrics } = await supabase
      .from('metrics')
      .select('name')
      .eq('habit_id', sleepHabit.id)

    const configuration = buildArchetypeConfiguration('sleep')
    const requiredNames = configuration.metrics.map((metric) => metric.name)
    const existingNames = new Set((metrics ?? []).map((metric) => metric.name))
    metricsSeeded = requiredNames.filter((name) => !existingNames.has(name))
  }

  const { data: metricsAfter, error: metricsError } = await supabase
    .from('metrics')
    .select('id, name')
    .eq('habit_id', sleepHabit.id)

  if (metricsError) {
    throw new Error(`Failed to load sleep metrics: ${metricsError.message}`)
  }

  const sleepDurationMetricId = resolveSleepDurationMetricId(metricsAfter ?? [])
  if (!sleepDurationMetricId) {
    if (options.dryRun) {
      throw new Error(
        'Sleep Duration (hours) metric is missing. Re-run with --write to migrate the Sleep habit and seed metrics before inserting logs.'
      )
    }
    throw new Error('Sleep Duration (hours) metric is not configured for the Sleep habit.')
  }

  return {
    habitId: sleepHabit.id,
    sleepDurationMetricId,
    archetypeUpdated: options.dryRun ? needsArchetypeUpdate : archetypeUpdated,
    metricsSeeded,
  }
}

export async function resolveSleepHabitForBootstrap(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<{ habitId: string; sleepDurationMetricId: string } | null> {
  const ready = await ensureSleepHabitReadyForBootstrap(supabase, userId, { dryRun: false })
  if (!ready) {
    return null
  }

  return {
    habitId: ready.habitId,
    sleepDurationMetricId: ready.sleepDurationMetricId,
  }
}
