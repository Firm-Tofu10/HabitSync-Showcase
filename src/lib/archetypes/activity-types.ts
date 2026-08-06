import type { ActivityArchetypeId } from './types'

/** Stable identifier for an activity type within an archetype vocabulary. */
export type ArchetypeActivityTypeId = string

export type ArchetypeActivityType = {
  id: ArchetypeActivityTypeId
  label: string
}

/** Per-habit default selection — stored in archetype_config. */
export type HabitActivityTypeConfig = {
  recommendedTypeId: ArchetypeActivityTypeId
}

export const HABIT_ACTIVITY_TYPE_CONFIG_KEY = 'habitActivityType'

/**
 * Future logging attachment point — not written by current log writers.
 * A future sprint may persist this on session/log metadata.
 */
export const LOG_ACTIVITY_TYPE_METADATA_KEY = 'activityTypeId'

const LEARNING_ACTIVITY_TYPES: readonly ArchetypeActivityType[] = [
  { id: 'coding', label: 'Coding' },
  { id: 'documentation', label: 'Documentation' },
  { id: 'planning', label: 'Planning' },
  { id: 'architecture', label: 'Architecture' },
  { id: 'research', label: 'Research' },
  { id: 'testing', label: 'Testing' },
  { id: 'debugging', label: 'Debugging' },
  { id: 'refactoring', label: 'Refactoring' },
] as const

const ARCHETYPE_ACTIVITY_TYPES: Partial<
  Record<ActivityArchetypeId, readonly ArchetypeActivityType[]>
> = {
  learning: LEARNING_ACTIVITY_TYPES,
}

export function listArchetypeActivityTypes(
  archetypeId: ActivityArchetypeId
): readonly ArchetypeActivityType[] {
  return ARCHETYPE_ACTIVITY_TYPES[archetypeId] ?? []
}

export function archetypeSupportsActivityTypes(archetypeId: ActivityArchetypeId): boolean {
  return listArchetypeActivityTypes(archetypeId).length > 0
}

export function findArchetypeActivityType(
  archetypeId: ActivityArchetypeId,
  typeId: string
): ArchetypeActivityType | null {
  return listArchetypeActivityTypes(archetypeId).find((type) => type.id === typeId) ?? null
}

export function formatArchetypeActivityTypeLabel(
  archetypeId: ActivityArchetypeId,
  typeId: string
): string {
  return findArchetypeActivityType(archetypeId, typeId)?.label ?? typeId
}

export function parseHabitActivityTypeConfig(value: unknown): HabitActivityTypeConfig | null {
  if (!value || typeof value !== 'object') {
    return null
  }

  const record = value as Record<string, unknown>
  const recommendedTypeId = record.recommendedTypeId

  if (typeof recommendedTypeId !== 'string' || !recommendedTypeId.trim()) {
    return null
  }

  return {
    recommendedTypeId: recommendedTypeId.trim(),
  }
}

export function readHabitActivityTypeConfigFromArchetypeConfig(
  archetypeConfig: unknown
): HabitActivityTypeConfig | null {
  if (!archetypeConfig || typeof archetypeConfig !== 'object') {
    return null
  }

  const record = archetypeConfig as Record<string, unknown>
  return parseHabitActivityTypeConfig(record[HABIT_ACTIVITY_TYPE_CONFIG_KEY])
}

export function mergeHabitActivityTypeConfigIntoArchetypeConfig(
  archetypeConfig: unknown,
  config: HabitActivityTypeConfig
): Record<string, unknown> {
  const base =
    archetypeConfig && typeof archetypeConfig === 'object'
      ? { ...(archetypeConfig as Record<string, unknown>) }
      : {}

  return {
    ...base,
    [HABIT_ACTIVITY_TYPE_CONFIG_KEY]: config,
  }
}

export function resolveRecommendedActivityTypeId(
  archetypeId: ActivityArchetypeId,
  archetypeConfig: unknown,
  fallbackTypeId?: ArchetypeActivityTypeId | null
): ArchetypeActivityTypeId | null {
  const fromConfig = readHabitActivityTypeConfigFromArchetypeConfig(archetypeConfig)
  if (fromConfig && findArchetypeActivityType(archetypeId, fromConfig.recommendedTypeId)) {
    return fromConfig.recommendedTypeId
  }

  if (fallbackTypeId && findArchetypeActivityType(archetypeId, fallbackTypeId)) {
    return fallbackTypeId
  }

  const first = listArchetypeActivityTypes(archetypeId)[0]
  return first?.id ?? null
}
