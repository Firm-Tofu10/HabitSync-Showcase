import {
  buildAlphaPortfolioCadence,
  type AlphaCadencePreset,
} from '@/lib/alpha/cadence'

export type HabitExpectationFrequency = 'daily' | 'weekly' | 'workdays' | 'custom'

export type HabitExpectationPriority = 'high' | 'medium' | 'low' | 'maintenance'

/** User-owned definition of successful habit completion — metadata only. */
export type HabitExpectation = {
  frequency: HabitExpectationFrequency
  targetCount: number
  deliberatePractice: boolean
  priority: HabitExpectationPriority
}

export const HABIT_EXPECTATION_CONFIG_KEY = 'habitExpectation'

const FREQUENCIES: readonly HabitExpectationFrequency[] = [
  'daily',
  'weekly',
  'workdays',
  'custom',
]

const PRIORITIES: readonly HabitExpectationPriority[] = [
  'high',
  'medium',
  'low',
  'maintenance',
]

export function defaultTargetCountForFrequency(
  frequency: HabitExpectationFrequency
): number {
  switch (frequency) {
    case 'weekly':
      return 1
    case 'workdays':
      return 5
    case 'daily':
    case 'custom':
    default:
      return 1
  }
}

export function expectationFrequencyToCadencePreset(
  frequency: HabitExpectationFrequency
): AlphaCadencePreset | null {
  switch (frequency) {
    case 'daily':
      return 'daily'
    case 'weekly':
      return 'weekly'
    case 'workdays':
      return 'workdays'
    case 'custom':
      return null
    default:
      return null
  }
}

function isHabitExpectationFrequency(value: unknown): value is HabitExpectationFrequency {
  return typeof value === 'string' && FREQUENCIES.includes(value as HabitExpectationFrequency)
}

function isHabitExpectationPriority(value: unknown): value is HabitExpectationPriority {
  return typeof value === 'string' && PRIORITIES.includes(value as HabitExpectationPriority)
}

export function parseHabitExpectation(value: unknown): HabitExpectation | null {
  if (!value || typeof value !== 'object') {
    return null
  }

  const record = value as Record<string, unknown>
  const frequency = record.frequency
  const targetCount = record.targetCount
  const deliberatePractice = record.deliberatePractice
  const priority = record.priority

  if (
    !isHabitExpectationFrequency(frequency) ||
    typeof targetCount !== 'number' ||
    !Number.isFinite(targetCount) ||
    targetCount < 1 ||
    typeof deliberatePractice !== 'boolean' ||
    !isHabitExpectationPriority(priority)
  ) {
    return null
  }

  return {
    frequency,
    targetCount: Math.round(targetCount),
    deliberatePractice,
    priority,
  }
}

export function readHabitExpectationFromConfig(
  archetypeConfig: unknown
): HabitExpectation | null {
  if (!archetypeConfig || typeof archetypeConfig !== 'object') {
    return null
  }

  const record = archetypeConfig as Record<string, unknown>
  return parseHabitExpectation(record[HABIT_EXPECTATION_CONFIG_KEY])
}

export function hasHabitExpectationInConfig(archetypeConfig: unknown): boolean {
  return readHabitExpectationFromConfig(archetypeConfig) !== null
}

export type HabitExpectationDraft = {
  frequency: HabitExpectationFrequency
  targetCount: number
  deliberatePractice: boolean
  priority: HabitExpectationPriority
}

export function normalizeHabitExpectationDraft(
  draft: HabitExpectationDraft
): HabitExpectation | { error: string } {
  if (!isHabitExpectationFrequency(draft.frequency)) {
    return { error: 'Select a frequency.' }
  }

  if (draft.frequency === 'custom') {
    return { error: 'Custom schedules are not available yet.' }
  }

  if (!isHabitExpectationPriority(draft.priority)) {
    return { error: 'Select a priority.' }
  }

  const targetCount = Math.round(Number(draft.targetCount))
  if (!Number.isFinite(targetCount) || targetCount < 1) {
    return { error: 'Target count must be at least 1.' }
  }

  return {
    frequency: draft.frequency,
    targetCount,
    deliberatePractice: Boolean(draft.deliberatePractice),
    priority: draft.priority,
  }
}

/**
 * Merge expectation into archetype_config and sync portfolioCadence for known frequencies.
 * Preserves unrelated config keys.
 */
export function mergeHabitExpectationIntoConfig(
  archetypeConfig: unknown,
  expectation: HabitExpectation
): Record<string, unknown> {
  const base =
    archetypeConfig && typeof archetypeConfig === 'object'
      ? { ...(archetypeConfig as Record<string, unknown>) }
      : {}

  const next: Record<string, unknown> = {
    ...base,
    [HABIT_EXPECTATION_CONFIG_KEY]: expectation,
  }

  const cadencePreset = expectationFrequencyToCadencePreset(expectation.frequency)
  if (cadencePreset) {
    next.portfolioCadence = buildAlphaPortfolioCadence(cadencePreset)
  }

  return next
}

export function formatHabitExpectationPriority(
  priority: HabitExpectationPriority
): string {
  switch (priority) {
    case 'high':
      return 'High'
    case 'medium':
      return 'Medium'
    case 'low':
      return 'Low'
    case 'maintenance':
      return 'Maintenance'
    default:
      return priority
  }
}

export function formatHabitExpectationFrequency(
  frequency: HabitExpectationFrequency
): string {
  switch (frequency) {
    case 'daily':
      return 'Daily'
    case 'weekly':
      return 'Weekly'
    case 'workdays':
      return 'Workdays'
    case 'custom':
      return 'Custom'
    default:
      return frequency
  }
}
