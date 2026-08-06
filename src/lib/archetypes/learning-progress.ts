import type { ActivityArchetypeId } from './types'

/** Per-habit recommended progress unit label — stored in archetype_config. */
export type HabitLearningProgressConfig = {
  recommendedUnit: string
}

export const HABIT_LEARNING_PROGRESS_CONFIG_KEY = 'learningProgress'

/** Structured metadata keys on learning session logs — metadata only, no engine consumption yet. */
export const LOG_PROGRESS_UNIT_METADATA_KEY = 'progressUnit'
export const LOG_PROGRESS_AMOUNT_METADATA_KEY = 'progressAmount'

export function parseHabitLearningProgressConfig(value: unknown): HabitLearningProgressConfig | null {
  if (!value || typeof value !== 'object') {
    return null
  }

  const record = value as Record<string, unknown>
  const recommendedUnit = record.recommendedUnit

  if (typeof recommendedUnit !== 'string' || !recommendedUnit.trim()) {
    return null
  }

  return {
    recommendedUnit: recommendedUnit.trim(),
  }
}

export function readHabitLearningProgressConfigFromArchetypeConfig(
  archetypeConfig: unknown
): HabitLearningProgressConfig | null {
  if (!archetypeConfig || typeof archetypeConfig !== 'object') {
    return null
  }

  const record = archetypeConfig as Record<string, unknown>
  return parseHabitLearningProgressConfig(record[HABIT_LEARNING_PROGRESS_CONFIG_KEY])
}

export function mergeHabitLearningProgressConfigIntoArchetypeConfig(
  archetypeConfig: unknown,
  config: HabitLearningProgressConfig
): Record<string, unknown> {
  const base =
    archetypeConfig && typeof archetypeConfig === 'object'
      ? { ...(archetypeConfig as Record<string, unknown>) }
      : {}

  return {
    ...base,
    [HABIT_LEARNING_PROGRESS_CONFIG_KEY]: config,
  }
}

export function formatLearningProgressFieldLabel(recommendedUnit: string): string {
  return `${recommendedUnit} Completed`
}

export function parseLearningProgressAmount(value: unknown): number | null {
  if (value === '' || value === null || value === undefined) {
    return null
  }

  const amount = Number(value)
  if (!Number.isFinite(amount) || amount <= 0 || amount > 9999) {
    return null
  }

  return amount
}

export function resolveHabitRecommendedLearningProgressUnit(
  archetypeId: ActivityArchetypeId,
  archetypeConfig: unknown,
  fallbackUnit?: string | null
): string | null {
  if (archetypeId !== 'learning') {
    return null
  }

  const fromConfig = readHabitLearningProgressConfigFromArchetypeConfig(archetypeConfig)
  if (fromConfig?.recommendedUnit) {
    return fromConfig.recommendedUnit
  }

  if (fallbackUnit?.trim()) {
    return fallbackUnit.trim()
  }

  return null
}
