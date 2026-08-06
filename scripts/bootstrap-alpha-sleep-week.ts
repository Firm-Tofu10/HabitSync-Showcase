/**
 * Bootstrap estimated sleep logs for the current calendar week (Monday through today).
 *
 * Dry run (default):
 *   npx tsx scripts/bootstrap-alpha-sleep-week.ts
 *
 * Apply:
 *   npx tsx scripts/bootstrap-alpha-sleep-week.ts --write
 *
 * Requires NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and ALPHA_USER_ID (optional).
 */
import { createClient } from '@supabase/supabase-js'

import {
  ALPHA_BOOTSTRAP_SLEEP_HOURS,
  bootstrapAlphaSleepWeek,
  ensureSleepHabitReadyForBootstrap,
} from '@/lib/sleep'
import type { Database } from '@/lib/database.types'
import { getCalendarTodayDateKey } from '@/lib/logs'

const USER_ID = '6739095e-55bf-46fa-9fa6-69e08948eb0d'

function getEnv(name: string): string {
  const value = process.env[name]
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`)
  }
  return value
}

async function resolveUserId(
  supabase: ReturnType<typeof createClient<Database>>
): Promise<string> {
  return process.env.ALPHA_USER_ID?.trim() || USER_ID
}

async function main() {
  const write = process.argv.includes('--write')
  const referenceDate =
    process.argv.find((arg) => arg.startsWith('--date='))?.slice('--date='.length) ??
    getCalendarTodayDateKey({ timezone: 'America/Denver', previousDayCutoffTime: '04:00' })

  const supabase = createClient<Database>(
    getEnv('NEXT_PUBLIC_SUPABASE_URL'),
    getEnv('SUPABASE_SERVICE_ROLE_KEY'),
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  const userId = await resolveUserId(supabase)
  const prepared = await ensureSleepHabitReadyForBootstrap(supabase, userId, { dryRun: !write })

  if (!prepared) {
    throw new Error('Sleep habit not found for alpha user.')
  }

  if (prepared.archetypeUpdated) {
    console.log('Sleep habit migrated to sleep archetype.')
  }
  if (prepared.metricsSeeded.length > 0) {
    console.log(`Seeded sleep metrics: ${prepared.metricsSeeded.join(', ')}`)
  } else if (!write) {
    console.log('Sleep metrics already configured.')
  }

  console.log(`Alpha sleep bootstrap (${write ? 'WRITE' : 'DRY RUN'})`)
  console.log(`User: ${userId}`)
  console.log(`Habit: ${prepared.habitId}`)
  console.log(`Reference date: ${referenceDate}`)
  console.log(`Hours per night: ${ALPHA_BOOTSTRAP_SLEEP_HOURS}`)

  const result = await bootstrapAlphaSleepWeek({
    supabase,
    userId,
    habitId: prepared.habitId,
    sleepDurationMetricId: prepared.sleepDurationMetricId,
    referenceDate,
    timeSettings: { timezone: 'America/Denver', previousDayCutoffTime: '04:00' },
    dryRun: !write,
  })

  console.log(`Week window: ${result.weekStart} → ${result.weekEnd}`)
  console.log(`Candidate dates: ${result.candidateDates.join(', ')}`)
  console.log(`Would insert: ${result.insertedDates.join(', ') || '(none)'}`)
  console.log(`Skipped existing: ${result.skippedDates.join(', ') || '(none)'}`)

  if (write) {
    const { fetchSleepEntries } = await import('@/lib/sleep')
    const entries = await fetchSleepEntries(supabase, prepared.habitId)
    console.log(`Verified sleep entries readable: ${entries.length}`)
    if (entries.length > 0) {
      console.log(
        `Latest: ${entries[0]?.date} — ${entries[0]?.durationHours}h${entries[0]?.confidence === 'estimated' ? ' (estimated)' : ''}`
      )
    }
    console.log('\nRefresh the Sleep overview in the browser to see Recent Activity.')
  } else {
    console.log('\nDry run complete. Re-run with --write to migrate, seed metrics, and insert estimated sleep logs.')
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
