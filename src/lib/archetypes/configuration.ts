import {
  DEFAULT_ACTIVITY_ARCHETYPE_ID,
  getActivityArchetype,
  isActivityArchetypeId,
} from './registry'
import type {
  ActivityArchetypeId,
  ArchetypeConfiguration,
  ArchetypeConfigurationOverrides,
  ArchetypeCoachingSettings,
} from './types'

function metricsEqual(
  a: ArchetypeConfiguration['metrics'],
  b: ArchetypeConfiguration['metrics']
): boolean {
  if (a.length !== b.length) return false
  return a.every(
    (metric, index) =>
      metric.name === b[index]?.name &&
      metric.unit === b[index]?.unit &&
      metric.direction === b[index]?.direction
  )
}

function categoriesEqual(
  a: ArchetypeConfiguration['categories'],
  b: ArchetypeConfiguration['categories']
): boolean {
  if (a.length !== b.length) return false
  return a.every(
    (category, index) =>
      category.id === b[index]?.id && category.label === b[index]?.label
  )
}

function mergeCoachingSettings(
  defaults: ArchetypeCoachingSettings,
  overrides?: Partial<ArchetypeCoachingSettings>
): ArchetypeCoachingSettings {
  if (!overrides) return { ...defaults }
  return {
    ...defaults,
    ...overrides,
    primaryMetricNames:
      overrides.primaryMetricNames ?? defaults.primaryMetricNames,
    coreCategoryIds: overrides.coreCategoryIds ?? defaults.coreCategoryIds,
  }
}

/**
 * Build a habit-level archetype configuration from registry defaults and optional overrides.
 * Stored independently from analytics/coaching engines.
 */
export function buildArchetypeConfiguration(
  archetypeId: ActivityArchetypeId,
  overrides?: ArchetypeConfigurationOverrides
): ArchetypeConfiguration {
  const archetype = getActivityArchetype(archetypeId)

  const metrics = overrides?.metrics ?? [...archetype.defaultMetrics]
  const categories = overrides?.categories ?? [...archetype.defaultCategories]
  const contextQuestions =
    overrides?.contextQuestions ?? [...archetype.defaultContextQuestions]
  const coachingSettings = mergeCoachingSettings(
    archetype.defaultCoachingSettings,
    overrides?.coachingSettings
  )

  return {
    archetypeId,
    metrics,
    categories,
    contextQuestions,
    coachingSettings,
    customizations: {
      metricsModified: overrides?.metrics
        ? !metricsEqual(metrics, archetype.defaultMetrics)
        : false,
      categoriesModified: overrides?.categories
        ? !categoriesEqual(categories, archetype.defaultCategories)
        : false,
      contextQuestionsModified: Boolean(overrides?.contextQuestions),
    },
  }
}

export function parseArchetypeConfiguration(
  value: unknown
): ArchetypeConfiguration | null {
  if (!value || typeof value !== 'object') return null

  const record = value as Record<string, unknown>
  const archetypeId = record.archetypeId

  if (typeof archetypeId !== 'string' || !isActivityArchetypeId(archetypeId)) {
    return null
  }

  const defaults = buildArchetypeConfiguration(archetypeId)

  return {
    archetypeId,
    metrics: Array.isArray(record.metrics)
      ? (record.metrics as ArchetypeConfiguration['metrics'])
      : defaults.metrics,
    categories: Array.isArray(record.categories)
      ? (record.categories as ArchetypeConfiguration['categories'])
      : defaults.categories,
    contextQuestions: Array.isArray(record.contextQuestions)
      ? (record.contextQuestions as ArchetypeConfiguration['contextQuestions'])
      : defaults.contextQuestions,
    coachingSettings:
      record.coachingSettings && typeof record.coachingSettings === 'object'
        ? mergeCoachingSettings(
            defaults.coachingSettings,
            record.coachingSettings as Partial<ArchetypeCoachingSettings>
          )
        : defaults.coachingSettings,
    customizations:
      record.customizations && typeof record.customizations === 'object'
        ? (record.customizations as ArchetypeConfiguration['customizations'])
        : defaults.customizations,
  }
}

export type HabitArchetypeSource = {
  activity_archetype_id?: string | null
  archetype_config?: unknown
}

/**
 * Resolve effective configuration for a habit row.
 * Legacy habits without persisted archetype metadata default to Aim Training.
 */
export function resolveHabitArchetypeConfiguration(
  habit: HabitArchetypeSource
): ArchetypeConfiguration {
  const archetypeId =
    habit.activity_archetype_id &&
    isActivityArchetypeId(habit.activity_archetype_id)
      ? habit.activity_archetype_id
      : DEFAULT_ACTIVITY_ARCHETYPE_ID

  const parsed = parseArchetypeConfiguration(habit.archetype_config)
  if (parsed && parsed.archetypeId === archetypeId) {
    return parsed
  }

  return buildArchetypeConfiguration(archetypeId)
}
