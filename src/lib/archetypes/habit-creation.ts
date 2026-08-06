import type { Database } from '@/lib/database.types'

import { buildArchetypeConfiguration } from './configuration'
import { getActivityArchetype } from './registry'
import type {
  ActivityArchetypeId,
  ArchetypeConfiguration,
  ArchetypeConfigurationOverrides,
  ArchetypeMetricDefinition,
} from './types'

export type CreateHabitPayload = {
  name: string
  userId: string
  archetypeId: ActivityArchetypeId
  /** Optional user label separate from archetype (e.g. "Gaming"). */
  userCategoryLabel?: string
  configOverrides?: ArchetypeConfigurationOverrides
}

export type HabitInsertRow = Database['public']['Tables']['habits']['Insert']

export type MetricInsertRow = Database['public']['Tables']['metrics']['Insert']

/**
 * Prepare habit insert payload with archetype metadata.
 */
export function buildHabitInsertPayload(input: CreateHabitPayload): {
  habit: HabitInsertRow
  configuration: ArchetypeConfiguration
} {
  const configuration = buildArchetypeConfiguration(
    input.archetypeId,
    input.configOverrides
  )
  const archetype = getActivityArchetype(input.archetypeId)

  return {
    habit: {
      name: input.name.trim(),
      user_id: input.userId,
      category: input.userCategoryLabel?.trim() || archetype.name,
      activity_archetype_id: input.archetypeId,
      archetype_config: configuration as unknown as Database['public']['Tables']['habits']['Insert']['archetype_config'],
    },
    configuration,
  }
}

/**
 * Build metric rows to seed for a new habit from archetype configuration.
 * Idempotent by metric name — callers should skip existing names if re-seeding.
 */
export function buildMetricSeedRows(
  habitId: string,
  configuration: ArchetypeConfiguration
): MetricInsertRow[] {
  return configuration.metrics.map((metric) => metricToInsertRow(habitId, metric))
}

export function metricToInsertRow(
  habitId: string,
  metric: ArchetypeMetricDefinition
): MetricInsertRow {
  return {
    habit_id: habitId,
    name: metric.name,
    unit: metric.unit,
    direction: metric.direction,
    baseline: metric.baseline ?? null,
    target: metric.target ?? null,
  }
}

/** Aim Training compatibility — matches SQL seed_aim_training_metrics values. */
export const AIM_TRAINING_SEED_METRIC_NAMES = [
  'Accuracy',
  'Score',
  'Kills',
  'Misses',
  'Targets',
] as const

export function getAimTrainingDefaultMetricNames(): string[] {
  return [...AIM_TRAINING_SEED_METRIC_NAMES]
}

export function configurationMatchesAimTrainingSeed(
  configuration: ArchetypeConfiguration
): boolean {
  if (configuration.archetypeId !== 'aim_training') return false

  const names = configuration.metrics.map((metric) => metric.name).sort()
  const expected = [...AIM_TRAINING_SEED_METRIC_NAMES].sort()

  return (
    names.length === expected.length &&
    names.every((name, index) => name === expected[index])
  )
}

/** Idempotent metric seeding when an existing habit changes archetype. */
export async function seedMissingMetricsForHabit(
  supabase: import('@supabase/supabase-js').SupabaseClient<import('@/lib/database.types').Database>,
  habitId: string,
  archetypeId: ActivityArchetypeId
): Promise<string[]> {
  const configuration = buildArchetypeConfiguration(archetypeId)
  const metricRows = buildMetricSeedRows(habitId, configuration)

  const { data: existingMetrics, error } = await supabase
    .from('metrics')
    .select('name')
    .eq('habit_id', habitId)

  if (error) {
    throw new Error(`Failed to load metrics for habit ${habitId}: ${error.message}`)
  }

  const existingNames = new Set((existingMetrics ?? []).map((metric) => metric.name))
  const missingMetrics = metricRows.filter((metric) => !existingNames.has(metric.name))

  if (missingMetrics.length > 0) {
    const { error: insertError } = await supabase.from('metrics').insert(missingMetrics)
    if (insertError) {
      throw new Error(`Failed to seed metrics for habit ${habitId}: ${insertError.message}`)
    }
  }

  return missingMetrics.map((metric) => metric.name)
}
