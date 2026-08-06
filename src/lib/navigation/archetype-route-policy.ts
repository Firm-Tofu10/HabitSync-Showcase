import {
  DEFAULT_ACTIVITY_ARCHETYPE_ID,
  isActivityArchetypeId,
} from '@/lib/archetypes/registry'
import type { ActivityArchetypeId } from '@/lib/archetypes/types'

import { habitSectionPath, type HabitSection } from './habit-routes'

const AIM_TRAINING_SECTIONS: readonly HabitSection[] = [
  'overview',
  'analytics',
  'history',
  'import',
  'settings',
]

const WATER_INTAKE_SECTIONS: readonly HabitSection[] = [
  'overview',
  'history',
  'settings',
]

const SLEEP_SECTIONS: readonly HabitSection[] = ['overview', 'history', 'settings']

const LEARNING_SECTIONS: readonly HabitSection[] = [
  'overview',
  'history',
  'settings',
]

const PREVIEW_ARCHETYPE_SECTIONS: readonly HabitSection[] = ['overview', 'settings']

/** Resolve persisted habit metadata to a registry archetype id. */
export function resolveHabitArchetypeId(
  activityArchetypeId: string | null | undefined
): ActivityArchetypeId {
  if (activityArchetypeId && isActivityArchetypeId(activityArchetypeId)) {
    return activityArchetypeId
  }
  return DEFAULT_ACTIVITY_ARCHETYPE_ID
}

function visibleSectionsFor(
  archetypeId: ActivityArchetypeId
): readonly HabitSection[] {
  switch (archetypeId) {
    case 'aim_training':
      return AIM_TRAINING_SECTIONS
    case 'water_intake':
      return WATER_INTAKE_SECTIONS
    case 'sleep':
      return SLEEP_SECTIONS
    case 'learning':
      return LEARNING_SECTIONS
    case 'running':
    case 'weightlifting':
    case 'reading':
    case 'custom':
      return PREVIEW_ARCHETYPE_SECTIONS
    default:
      return AIM_TRAINING_SECTIONS
  }
}

export function isHabitSectionVisible(
  archetypeId: ActivityArchetypeId,
  section: HabitSection
): boolean {
  return visibleSectionsFor(archetypeId).includes(section)
}

/**
 * When a section is unsupported for an archetype, return the redirect target.
 * Returns null when the section is allowed.
 */
export function getUnsupportedSectionRedirect(
  archetypeId: ActivityArchetypeId,
  section: HabitSection,
  habitId: string
): string | null {
  if (isHabitSectionVisible(archetypeId, section)) {
    return null
  }
  return habitSectionPath(habitId, 'overview')
}

export function listVisibleHabitSections(
  archetypeId: ActivityArchetypeId
): readonly HabitSection[] {
  return visibleSectionsFor(archetypeId)
}
