/**
 * Alternative Fulfillment Runtime Adoption — live verification CLI.
 *
 * Usage:
 *   npx tsx scripts/alternative-fulfillment-runtime-adoption.ts
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { createClient } from '@supabase/supabase-js'

import type { Database } from '@/lib/database.types'
import {
  formatAlternativeFulfillmentRuntimeAdoptionReport,
  runAlternativeFulfillmentRuntimeAdoption,
} from '@/lib/debug/alternative-fulfillment-runtime-adoption'

function loadEnvLocal(): void {
  const envPath = resolve(process.cwd(), '.env.local')
  const content = readFileSync(envPath, 'utf8')
  for (const line of content.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    const key = trimmed.slice(0, eq)
    const value = trimmed.slice(eq + 1)
    if (!process.env[key]) {
      process.env[key] = value
    }
  }
}

function getEnv(name: string): string {
  const value = process.env[name]
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`)
  }
  return value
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

  const user = data.users.find((entry) => entry.email?.toLowerCase() === email.toLowerCase())

  if (!user) {
    throw new Error(`No auth user found for email ${email}`)
  }

  return user.id
}

async function main() {
  loadEnvLocal()
  const supabaseUrl = getEnv('NEXT_PUBLIC_SUPABASE_URL')
  const serviceRoleKey = getEnv('SUPABASE_SERVICE_ROLE_KEY')
  const supabase = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const userId = await resolveUserId(supabase)
  const report = await runAlternativeFulfillmentRuntimeAdoption(supabase, userId)
  console.log(formatAlternativeFulfillmentRuntimeAdoptionReport(report))
  process.exit(report.overallStatus === 'PASS' ? 0 : 1)
}

void main()
