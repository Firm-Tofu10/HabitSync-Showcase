import type { ActivityArchetypeId } from '@/lib/archetypes/types'

/** UI-only helpers for habit creation — not part of archetype architecture. */

export const HABIT_NAME_PLACEHOLDERS: Record<ActivityArchetypeId, string> = {
  aim_training: 'e.g. Kovaaks Practice',
  water_intake: 'e.g. Daily Water',
  sleep: 'e.g. Nightly Sleep',
  running: 'e.g. Morning Run',
  weightlifting: 'e.g. Gym Sessions',
  reading: 'e.g. Evening Reading',
  learning: 'e.g. Cybersecurity Development',
  custom: 'e.g. My Habit',
}

export function getHabitNamePlaceholder(archetypeId: ActivityArchetypeId): string {
  return HABIT_NAME_PLACEHOLDERS[archetypeId] ?? 'Name your habit'
}

/**
 * Suggest a default habit name when the user picks an archetype.
 * Fills when empty or when the current name still matches the previous archetype default.
 */
export function suggestHabitNameOnArchetypeChange(input: {
  currentName: string
  previousArchetypeName: string | undefined
  nextArchetypeName: string
}): string {
  const trimmed = input.currentName.trim()
  if (!trimmed) {
    return input.nextArchetypeName
  }
  if (input.previousArchetypeName && trimmed === input.previousArchetypeName) {
    return input.nextArchetypeName
  }
  return input.currentName
}

export function isHabitNameValid(name: string): boolean {
  return name.trim().length > 0
}

export function habitNameValidationMessage(name: string): string | null {
  if (!name.trim()) {
    return 'Enter a name for this habit — it appears on your dashboard and habit list.'
  }
  return null
}
