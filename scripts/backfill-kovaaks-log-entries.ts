/**
 * One-time repair utility: backfill missing canonical log_entries for
 * historical Kovaaks imports when deterministic metric values still exist.
 *
 * Default mode is dry-run.
 *   npx tsx scripts/backfill-kovaaks-log-entries.ts
 *
 * Write mode:
 *   npx tsx scripts/backfill-kovaaks-log-entries.ts --write
 */
import { createClient } from '@supabase/supabase-js'

type DbMetric = {
  id: string
  habit_id: string | null
  name: string
}

type CandidateLog = {
  id: string
  habit_id: string | null
  source: string
  score: number | null
  accuracy: number | null
  kills: number | null
  misses: number | null
}

type Rejection = {
  logId: string
  reason: string
}

type EntryInsert = {
  log_id: string
  metric_id: string
  value: number
}

const REQUIRED_METRICS = ['Accuracy', 'Score', 'Kills', 'Misses'] as const
type RequiredMetric = (typeof REQUIRED_METRICS)[number]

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

function metricValueFromLog(log: CandidateLog, metric: RequiredMetric): number | null {
  switch (metric) {
    case 'Accuracy':
      return log.accuracy
    case 'Score':
      return log.score
    case 'Kills':
      return log.kills
    case 'Misses':
      return log.misses
    default:
      return null
  }
}

function buildMetricMap(metrics: DbMetric[]): Map<string, Map<string, string>> {
  const byHabit = new Map<string, Map<string, string>>()

  for (const metric of metrics) {
    if (!metric.habit_id) continue
    const existing = byHabit.get(metric.habit_id) ?? new Map<string, string>()
    existing.set(metric.name, metric.id)
    byHabit.set(metric.habit_id, existing)
  }

  return byHabit
}

function buildRepairRows(
  logs: CandidateLog[],
  metricMapByHabit: Map<string, Map<string, string>>
): {
  inserts: EntryInsert[]
  unrecoverable: Rejection[]
} {
  const inserts: EntryInsert[] = []
  const unrecoverable: Rejection[] = []

  for (const log of logs) {
    if (!log.habit_id) {
      unrecoverable.push({
        logId: log.id,
        reason: 'missing_habit_id',
      })
      continue
    }

    const metricMap = metricMapByHabit.get(log.habit_id)
    if (!metricMap) {
      unrecoverable.push({
        logId: log.id,
        reason: 'habit_metrics_not_found',
      })
      continue
    }

    let rejected = false
    for (const metricName of REQUIRED_METRICS) {
      const metricId = metricMap.get(metricName)
      if (!metricId) {
        unrecoverable.push({
          logId: log.id,
          reason: `missing_metric_definition:${metricName}`,
        })
        rejected = true
        break
      }

      const value = metricValueFromLog(log, metricName)
      if (value === null || !Number.isFinite(value)) {
        unrecoverable.push({
          logId: log.id,
          reason: `missing_legacy_value:${metricName}`,
        })
        rejected = true
        break
      }

      inserts.push({
        log_id: log.id,
        metric_id: metricId,
        value,
      })
    }

    if (rejected) {
      // Remove any partial entries added for this log before rejection.
      for (let idx = inserts.length - 1; idx >= 0; idx -= 1) {
        if (inserts[idx]?.log_id === log.id) {
          inserts.splice(idx, 1)
        }
      }
    }
  }

  return { inserts, unrecoverable }
}

async function main() {
  const { write } = parseArgs()

  const supabaseUrl = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!supabaseUrl) {
    throw new Error(
      'Missing SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) environment variable'
    )
  }
  const serviceRoleKey = getEnv('SUPABASE_SERVICE_ROLE_KEY')

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const { data: candidateRows, error: candidateError } = await supabase
    .from('logs')
    .select('id, habit_id, source, score, accuracy, kills, misses, log_entries!left(id)')
    .eq('source', 'kovaaks')
    .is('log_entries.id', null)

  if (candidateError) {
    throw new Error(`Failed to load candidate logs: ${candidateError.message}`)
  }

  const candidates: CandidateLog[] = (candidateRows ?? []).map((row) => ({
    id: row.id,
    habit_id: row.habit_id,
    source: row.source,
    score: row.score,
    accuracy: row.accuracy,
    kills: row.kills,
    misses: row.misses,
  }))

  if (candidates.length === 0) {
    console.log('No Kovaaks logs with missing canonical log_entries were found.')
    return
  }

  const habitIds = [...new Set(candidates.map((entry) => entry.habit_id).filter(Boolean))]
  const { data: metrics, error: metricsError } = await supabase
    .from('metrics')
    .select('id, habit_id, name')
    .in('habit_id', habitIds)
    .in('name', [...REQUIRED_METRICS])

  if (metricsError) {
    throw new Error(`Failed to load habit metrics: ${metricsError.message}`)
  }

  const metricMapByHabit = buildMetricMap((metrics ?? []) as DbMetric[])
  const { inserts, unrecoverable } = buildRepairRows(candidates, metricMapByHabit)

  const repairableLogIds = new Set(inserts.map((entry) => entry.log_id))

  console.log(
    JSON.stringify(
      {
        mode: write ? 'write' : 'dry-run',
        candidateLogs: candidates.length,
        repairableSessions: repairableLogIds.size,
        unrecoverableSessions: unrecoverable.length,
        entryRowsToInsert: inserts.length,
      },
      null,
      2
    )
  )

  if (unrecoverable.length > 0) {
    console.log('\nUnrecoverable sessions:')
    for (const item of unrecoverable) {
      console.log(`- ${item.logId}: ${item.reason}`)
    }
  }

  if (!write) {
    console.log('\nDry-run complete. Re-run with --write to apply repair.')
    return
  }

  if (inserts.length === 0) {
    console.log('\nNothing to write.')
    return
  }

  const { error: insertError } = await supabase.from('log_entries').insert(inserts)
  if (insertError) {
    throw new Error(`Failed to insert repaired log_entries: ${insertError.message}`)
  }

  console.log(`\nInserted ${inserts.length} log_entries for ${repairableLogIds.size} sessions.`)
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
