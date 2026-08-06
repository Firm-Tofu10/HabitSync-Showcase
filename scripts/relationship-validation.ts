/**
 * Relationship Validation Engine — deterministic relationship diagnostics.
 *
 * Usage:
 *   npx tsx scripts/relationship-validation.ts
 *   npx tsx scripts/relationship-validation.ts --json
 *
 * Requires:
 *   NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 *   ALPHA_USER_ID (optional)
 */
import { createClient } from '@supabase/supabase-js'

import { fetchLogsForDisplay } from '@/lib/analytics/fetch-sessions'
import { buildAllHabitPlatformSummaries } from '@/lib/archetypes/platform-analytics'
import type { Database } from '@/lib/database.types'
import { composeGoalDashboardIndex } from '@/lib/goals/goal-dashboard'
import { createSupabaseGoalRepository } from '@/lib/goals/supabase-goal-repository'
import { loadGoalsOrganizationState } from '@/lib/goals/organization'
import { createSupabaseHabitRelationshipRepository } from '@/lib/habits/supabase-habit-relationship-repository'
import {
  formatRelationshipValidationReport,
  runRelationshipValidation,
  serializeRelationshipValidationReport,
} from '@/lib/relationship-validation'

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
  const { json, referenceDate, timezone } = parseArgs()
  const supabaseUrl = getEnv('NEXT_PUBLIC_SUPABASE_URL')
  const serviceRoleKey = getEnv('SUPABASE_SERVICE_ROLE_KEY')
  const supabase = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const userId = await resolveUserId(supabase)
  const resolvedReferenceDate = referenceDate ?? new Date().toISOString().slice(0, 10)
  const resolvedTimezone = timezone ?? 'America/Denver'

  console.log(`Relationship validation for user ${userId}`)
  console.log(`Reference date: ${resolvedReferenceDate}`)
  console.log(`Timezone: ${resolvedTimezone}`)
  console.log('')

  const { data: habitRows, error: habitError } = await supabase
    .from('habits')
    .select('*')
    .eq('user_id', userId)
    .order('name')

  if (habitError) {
    throw new Error(`Failed to load habits: ${habitError.message}`)
  }

  const habits = habitRows ?? []
  const goalRepository = createSupabaseGoalRepository(supabase)
  const relationshipRepository = createSupabaseHabitRelationshipRepository(supabase)

  const [platformSummaries, organization, relationships] = await Promise.all([
    buildAllHabitPlatformSummaries(supabase, habits, resolvedReferenceDate),
    loadGoalsOrganizationState(goalRepository, supabase, userId),
    relationshipRepository.listForUser(userId),
  ])

  const goalIndex = composeGoalDashboardIndex({
    goals: organization.goals,
    habitRows: habits,
    habitGoalMap: organization.habitGoalMap,
    platformSummaries,
    referenceDate: resolvedReferenceDate,
  })

  const logsByHabitId = new Map<string, Awaited<ReturnType<typeof fetchLogsForDisplay>>>()
  await Promise.all(
    habits.map(async (habit) => {
      const logs = await fetchLogsForDisplay(supabase, habit.id)
      logsByHabitId.set(habit.id, logs)
    })
  )

  const report = runRelationshipValidation({
    userId,
    referenceDate: resolvedReferenceDate,
    timezone: resolvedTimezone,
    habits,
    relationships,
    goals: organization.goals,
    goalHabitMap: organization.habitGoalMap,
    platformSummaries,
    logsByHabitId,
    goalIndex,
  })

  if (json) {
    console.log(serializeRelationshipValidationReport(report))
  } else {
    console.log(formatRelationshipValidationReport(report))
  }

  if (report.overallStatus === 'FAIL') {
    process.exitCode = 1
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
