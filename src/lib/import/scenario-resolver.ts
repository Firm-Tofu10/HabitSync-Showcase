import type { SupabaseClient } from '@supabase/supabase-js'

import type { Database } from '@/lib/database.types'

export type ScenarioResolveResult = {
  scenarioId: string
  created: boolean
  resolvedName: string
}

type CachedScenario = {
  scenarioId: string
  resolvedName: string
}

/** Batch-scoped cache keyed by normalized scenario lookup key. */
export type ScenarioCache = Map<string, CachedScenario>

const UNIQUE_VIOLATION_CODE = '23505'

/**
 * Trim and collapse internal whitespace for DB scenario names.
 */
export function normalizeScenarioName(name: string): string {
  return name.trim().replace(/\s+/g, ' ')
}

/** Case-insensitive cache key for batch scenario resolution. */
export function scenarioCacheKey(resolvedName: string): string {
  return normalizeScenarioName(resolvedName).toLowerCase()
}

/** Create an empty batch cache for scenario resolution. */
export function createScenarioCache(): ScenarioCache {
  return new Map()
}

async function findScenarioByName(
  supabase: SupabaseClient<Database>,
  habitId: string,
  resolvedName: string
): Promise<{ id: string; name: string } | null> {
  const { data, error } = await supabase
    .from('scenarios')
    .select('id, name')
    .eq('habit_id', habitId)
    .eq('name', resolvedName)
    .maybeSingle()

  if (error) {
    throw new Error(`Failed to load scenario: ${error.message}`)
  }

  return data
}

function cacheScenario(
  cache: ScenarioCache,
  resolvedName: string,
  scenarioId: string
): CachedScenario {
  const entry = { scenarioId, resolvedName }
  cache.set(scenarioCacheKey(resolvedName), entry)
  return entry
}

/**
 * Resolve a scenario name to `scenarios.id`, auto-creating when missing.
 * Uses `UNIQUE (habit_id, name)` and re-selects on insert race conflicts.
 */
export async function resolveScenario(
  supabase: SupabaseClient<Database>,
  habitId: string,
  scenarioName: string,
  cache: ScenarioCache
): Promise<ScenarioResolveResult> {
  const resolvedName = normalizeScenarioName(scenarioName)
  if (!resolvedName) {
    throw new Error('scenarioName must not be empty')
  }

  const cached = cache.get(scenarioCacheKey(resolvedName))
  if (cached) {
    return {
      scenarioId: cached.scenarioId,
      created: false,
      resolvedName: cached.resolvedName,
    }
  }

  const existing = await findScenarioByName(supabase, habitId, resolvedName)
  if (existing) {
    cacheScenario(cache, existing.name, existing.id)
    return {
      scenarioId: existing.id,
      created: false,
      resolvedName: existing.name,
    }
  }

  const { data, error } = await supabase
    .from('scenarios')
    .insert({ habit_id: habitId, name: resolvedName })
    .select('id, name')
    .single()

  if (!error && data) {
    cacheScenario(cache, data.name, data.id)
    return {
      scenarioId: data.id,
      created: true,
      resolvedName: data.name,
    }
  }

  if (error?.code === UNIQUE_VIOLATION_CODE) {
    const raced = await findScenarioByName(supabase, habitId, resolvedName)
    if (!raced) {
      throw new Error(
        `Scenario unique conflict but re-select failed for "${resolvedName}"`
      )
    }

    cacheScenario(cache, raced.name, raced.id)
    return {
      scenarioId: raced.id,
      created: false,
      resolvedName: raced.name,
    }
  }

  throw new Error(`Failed to create scenario: ${error?.message ?? 'unknown error'}`)
}
