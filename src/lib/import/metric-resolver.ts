import type { SupabaseClient } from '@supabase/supabase-js'

import type { Database } from '@/lib/database.types'

export type HabitMetricRow = {
  id: string
  name: string
}

export type HabitMetricsCache = Map<string, HabitMetricRow>

export type ResolvedMetricEntry = {
  metricId: string
  name: string
  value: number
}

export type MetricResolveSuccess = {
  ok: true
  entries: ResolvedMetricEntry[]
  unmappedKeys: string[]
}

export type MetricResolveFailure = {
  ok: false
  missingRequired: string[]
}

export type MetricResolveResult = MetricResolveSuccess | MetricResolveFailure

export type MetricPreflightResult =
  | {
      ok: true
      metricsCache: HabitMetricsCache
    }
  | {
      ok: false
      missingRequired: string[]
    }

/**
 * Load all metrics for a habit into a name-keyed cache.
 */
export async function loadHabitMetrics(
  supabase: SupabaseClient<Database>,
  habitId: string
): Promise<HabitMetricsCache> {
  const { data, error } = await supabase
    .from('metrics')
    .select('id, name')
    .eq('habit_id', habitId)

  if (error) {
    throw new Error(`Failed to load habit metrics: ${error.message}`)
  }

  const cache: HabitMetricsCache = new Map()

  for (const row of data ?? []) {
    cache.set(row.name, { id: row.id, name: row.name })
  }

  return cache
}

/**
 * Return required metric names that are missing from the habit.
 */
export function findMissingRequiredMetrics(
  metricsCache: HabitMetricsCache,
  requiredMetricNames: readonly string[]
): string[] {
  return requiredMetricNames.filter((name) => !metricsCache.has(name))
}

/**
 * Batch preflight: load metrics and verify required names exist.
 */
export async function preflightHabitMetrics(
  supabase: SupabaseClient<Database>,
  habitId: string,
  requiredMetricNames: readonly string[]
): Promise<MetricPreflightResult> {
  const metricsCache = await loadHabitMetrics(supabase, habitId)
  const missingRequired = findMissingRequiredMetrics(
    metricsCache,
    requiredMetricNames
  )

  if (missingRequired.length > 0) {
    return { ok: false, missingRequired }
  }

  return { ok: true, metricsCache }
}

/**
 * Map canonical metric values to DB metric IDs for `log_entries` writes.
 * Required metrics must already exist in the cache (use preflight first).
 */
export function resolveMetricValues(
  metricsCache: HabitMetricsCache,
  metricValues: Record<string, number>,
  requiredMetricNames: readonly string[]
): MetricResolveResult {
  const missingRequired = findMissingRequiredMetrics(
    metricsCache,
    requiredMetricNames
  )

  if (missingRequired.length > 0) {
    return { ok: false, missingRequired }
  }

  const entries: ResolvedMetricEntry[] = []
  const unmappedKeys: string[] = []

  for (const [name, value] of Object.entries(metricValues)) {
    const metric = metricsCache.get(name)
    if (!metric) {
      unmappedKeys.push(name)
      continue
    }

    entries.push({
      metricId: metric.id,
      name,
      value,
    })
  }

  return { ok: true, entries, unmappedKeys }
}
