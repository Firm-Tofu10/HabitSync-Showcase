/**
 * Migrate deterministically tagged Boot.dev sessions from HabitSync Development → Boot.dev.
 *
 * Dry run (default):
 *   npx tsx scripts/migrate-bootdev-sessions.ts
 *
 * Apply:
 *   npx tsx scripts/migrate-bootdev-sessions.ts --write
 *
 * Requires NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and ALPHA_USER_ID (optional).
 */
import { createClient } from '@supabase/supabase-js'

import {
  filterDeterministicBootDevLogIds,
  migrateDeterministicBootDevSessions,
} from '@/lib/alpha/historical-habit-migration'
import type { Database } from '@/lib/database.types'

const USER_ID = '6739095e-55bf-46fa-9fa6-69e08948eb0d'
const HABITSYNC_HABIT_ID = '85bbbb9a-1047-48aa-b6c4-ee2192b225ac'
const BOOTDEV_HABIT_ID = 'a86382cc-fd73-435d-a7b1-7c3001dd55dd'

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
  const supabase = createClient<Database>(
    getEnv('NEXT_PUBLIC_SUPABASE_URL'),
    getEnv('SUPABASE_SERVICE_ROLE_KEY'),
    { auth: { persistSession: false, autoRefreshToken: false } }
  )

  const userId = await resolveUserId(supabase)

  const { data: candidates, error } = await supabase
    .from('logs')
    .select('id, date, metadata')
    .eq('user_id', userId)
    .eq('habit_id', HABITSYNC_HABIT_ID)
    .eq('source', 'learning')

  if (error) {
    throw new Error(error.message)
  }

  const rows = (candidates ?? []).map((row) => {
    const metadata =
      row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
        ? (row.metadata as Record<string, unknown>)
        : null
    return {
      id: row.id,
      date: row.date,
      topic: typeof metadata?.topic === 'string' ? metadata.topic : null,
    }
  })

  const logIds = filterDeterministicBootDevLogIds(rows)

  console.log(`Boot.dev session migration (${write ? 'WRITE' : 'DRY RUN'})`)
  console.log(`User: ${userId}`)
  console.log(`Candidate Boot.dev sessions: ${logIds.length}`)
  for (const row of rows.filter((row) => logIds.includes(row.id))) {
    console.log(`  ${row.date} — ${row.topic}`)
  }

  if (!write) {
    console.log('Pass --write to migrate logs and remap metric entries.')
    return
  }

  const result = await migrateDeterministicBootDevSessions(supabase, {
    userId,
    sourceHabitId: HABITSYNC_HABIT_ID,
    targetHabitId: BOOTDEV_HABIT_ID,
  })

  console.log(JSON.stringify(result, null, 2))
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
