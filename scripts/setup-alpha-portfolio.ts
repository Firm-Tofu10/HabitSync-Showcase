/**
 * Alpha Sprint A — create the representative Goal portfolio and habit membership.
 *
 * Dry run (default):
 *   npx tsx scripts/setup-alpha-portfolio.ts
 *
 * Apply changes:
 *   npx tsx scripts/setup-alpha-portfolio.ts --write
 *
 * Requires:
 *   NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 *   ALPHA_USER_ID (optional — otherwise ALPHA_USER_EMAIL is resolved via auth.users)
 */
import { createClient } from '@supabase/supabase-js'

import { setupAlphaPortfolio } from '@/lib/alpha/setup-alpha-portfolio'
import type { Database } from '@/lib/database.types'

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

  console.log(`Alpha portfolio setup for user ${userId}`)
  console.log(write ? 'Mode: WRITE' : 'Mode: DRY RUN (pass --write to apply)')

  if (!write) {
    const { data: habits } = await supabase.from('habits').select('id, name').eq('user_id', userId)
    const { data: goals } = await supabase.from('goals').select('id, title').eq('user_id', userId)
    console.log(`Existing habits: ${habits?.length ?? 0}`)
    console.log(`Existing goals: ${goals?.length ?? 0}`)
    console.log('Re-run with --write to create goals, habits, and associations.')
    return
  }

  const result = await setupAlphaPortfolio(supabase, userId)

  console.log(JSON.stringify(result, null, 2))
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
