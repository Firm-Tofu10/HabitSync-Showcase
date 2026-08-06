/**
 * Portfolio Repair Engine — inspect, detect drift, repair, verify, report.
 *
 * Dry run (default):
 *   npx tsx scripts/portfolio-repair.ts
 *
 * Apply repairs:
 *   npx tsx scripts/portfolio-repair.ts --write
 *
 * Requires:
 *   NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 *   ALPHA_USER_ID (optional)
 */
import { createClient } from '@supabase/supabase-js'

import type { Database } from '@/lib/database.types'
import { runPortfolioRepair } from '@/lib/portfolio-repair'

function getEnv(name: string): string {
  const value = process.env[name]
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`)
  }
  return value
}

function parseArgs() {
  return {
    write: process.argv.includes('--write'),
  }
}

async function resolveUserId(supabase: ReturnType<typeof createClient<Database>>): Promise<string> {
  const explicitUserId = process.env.ALPHA_USER_ID?.trim()
  if (explicitUserId) {
    return explicitUserId
  }

  const email = process.env.ALPHA_USER_EMAIL?.trim() ?? 'brysonnbenson10@gmail.com'
  const { data, error } = await supabase.auth.admin.listUsers({ page: 1, perPage: 200 })

  if (error) {
    throw new Error(`Failed to list users: ${error.message}`)
  }

  const user = data.users.find(
    (entry) => entry.email?.toLowerCase() === email.toLowerCase()
  )

  if (!user) {
    throw new Error(`No auth user found for email ${email}`)
  }

  return user.id
}

async function main() {
  const { write } = parseArgs()
  const supabaseUrl = getEnv('NEXT_PUBLIC_SUPABASE_URL')
  const serviceRoleKey = getEnv('SUPABASE_SERVICE_ROLE_KEY')
  const supabase = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const userId = await resolveUserId(supabase)

  console.log(`Portfolio repair for user ${userId}`)
  console.log(write ? 'Mode: WRITE' : 'Mode: DRY RUN (pass --write to apply)')

  const report = await runPortfolioRepair(supabase, userId, { dryRun: !write })

  console.log(report.summary)
  console.log('')
  console.log(JSON.stringify(report, null, 2))
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
