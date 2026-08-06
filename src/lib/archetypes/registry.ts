import { aimTrainingArchetype } from './definitions/aim-training'
import { learningArchetype } from './definitions/learning'
import { sleepArchetype } from './definitions/sleep'
import { waterIntakeArchetype } from './definitions/water-intake'
import {
  customArchetype,
  readingArchetype,
  runningArchetype,
  weightliftingArchetype,
} from './definitions/stubs'
import type { ActivityArchetype, ActivityArchetypeId } from './types'

const ARCHETYPE_REGISTRY: Record<ActivityArchetypeId, ActivityArchetype> = {
  aim_training: aimTrainingArchetype,
  running: runningArchetype,
  weightlifting: weightliftingArchetype,
  reading: readingArchetype,
  learning: learningArchetype,
  water_intake: waterIntakeArchetype,
  sleep: sleepArchetype,
  custom: customArchetype,
}

/** Default archetype for legacy habits without persisted archetype metadata. */
export const DEFAULT_ACTIVITY_ARCHETYPE_ID: ActivityArchetypeId = 'aim_training'

/** All registered archetype IDs in display order. */
export const ARCHETYPE_DISPLAY_ORDER: ActivityArchetypeId[] = [
  'aim_training',
  'running',
  'weightlifting',
  'reading',
  'learning',
  'water_intake',
  'sleep',
  'custom',
]

export function isActivityArchetypeId(value: string): value is ActivityArchetypeId {
  return value in ARCHETYPE_REGISTRY
}

export function getActivityArchetype(
  archetypeId: ActivityArchetypeId
): ActivityArchetype {
  return ARCHETYPE_REGISTRY[archetypeId]
}

export function getActivityArchetypeOrDefault(
  archetypeId: string | null | undefined
): ActivityArchetype {
  if (archetypeId && isActivityArchetypeId(archetypeId)) {
    return getActivityArchetype(archetypeId)
  }
  return getActivityArchetype(DEFAULT_ACTIVITY_ARCHETYPE_ID)
}

export function listActivityArchetypes(): ActivityArchetype[] {
  return ARCHETYPE_DISPLAY_ORDER.map((id) => ARCHETYPE_REGISTRY[id])
}

export function listCreatableArchetypes(): ActivityArchetype[] {
  return listActivityArchetypes()
}

export function getArchetypeSuggestedMetrics(archetypeId: ActivityArchetypeId) {
  return getActivityArchetype(archetypeId).defaultMetrics
}

export function getArchetypeSuggestedCategories(archetypeId: ActivityArchetypeId) {
  return getActivityArchetype(archetypeId).defaultCategories
}

export function getArchetypeSuggestedContextQuestions(
  archetypeId: ActivityArchetypeId
) {
  return getActivityArchetype(archetypeId).defaultContextQuestions
}

export function getArchetypeCoachingSettings(archetypeId: ActivityArchetypeId) {
  return getActivityArchetype(archetypeId).defaultCoachingSettings
}
