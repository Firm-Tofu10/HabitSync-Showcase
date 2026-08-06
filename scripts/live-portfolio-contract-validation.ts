/**
 * Live Portfolio Contract Validation — runs existing diagnostics against live data.
 *
 * Usage:
 *   npx tsx scripts/live-portfolio-contract-validation.ts
 *   npx tsx scripts/live-portfolio-contract-validation.ts --json
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { createClient } from '@supabase/supabase-js'

import type { Database } from '@/lib/database.types'
import { runPortfolioRepair } from '@/lib/portfolio-repair'
import {
  runLivePortfolioContractValidation,
  formatLivePortfolioContractReport,
  serializeLivePortfolioContractReport,
} from '@/lib/debug/live-portfolio-contract-validation'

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

function parseArgs() {
  return {
    json: process.argv.includes('--json'),
    referenceDate: process.argv.find((arg) => arg.startsWith('--date='))?.slice('--date='.length),
    timezone: process.argv.find((arg) => arg.startsWith('--timezone='))?.slice('--timezone='.length),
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
  loadEnvLocal()
  const { json, referenceDate, timezone } = parseArgs()
  const supabaseUrl = getEnv('NEXT_PUBLIC_SUPABASE_URL')
  const serviceRoleKey = getEnv('SUPABASE_SERVICE_ROLE_KEY')
  const supabase = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const userId = await resolveUserId(supabase)
  const resolvedReferenceDate = referenceDate ?? new Date().toISOString().slice(0, 10)
  const resolvedTimezone = timezone ?? 'America/Denver'

  console.log('=== Portfolio Repair Engine ===')
  const repairReport = await runPortfolioRepair(supabase, userId, {
    dryRun: true,
    referenceDate: resolvedReferenceDate,
  })
  console.log(repairReport.summary)
  console.log('')

  console.log('=== Relationship Validation Engine ===')
  const report = await runLivePortfolioContractValidation(supabase, userId, {
    referenceDate: resolvedReferenceDate,
    timezone: resolvedTimezone,
  })

  if (json) {
    console.log(serializeLivePortfolioContractReport(report))
  } else {
    console.log(formatLivePortfolioContractReport(report))
  }

  if (report.overallStatus === 'FAIL') {
    process.exitCode = 1
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
