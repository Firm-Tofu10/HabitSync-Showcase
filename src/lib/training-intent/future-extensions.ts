import type { ActivityArchetypeId } from '@/lib/archetypes/types'

import type { TrainingIntent } from './types'

/** Future archetype-specific intent mappings — declared only. */
export type ArchetypeIntentMapping = {
  archetypeId: ActivityArchetypeId
  intentLabels: Partial<Record<TrainingIntent, string>>
  readinessLabels?: Partial<Record<string, string>>
}

export const FUTURE_ARCHETYPE_INTENT_MAPPINGS: ArchetypeIntentMapping[] = [
  {
    archetypeId: 'running',
    intentLabels: {
      WARMUP: 'Race Preparation',
      MAINTAIN: 'Maintenance Miles',
      IMPROVE: 'Build Phase',
      INTENSIVE: 'Peak Block',
    },
  },
  {
    archetypeId: 'reading',
    intentLabels: {
      MAINTAIN: 'Retention',
      IMPROVE: 'Deep Improvement',
      WARMUP: 'Focus Activation',
      INTENSIVE: 'Study Sprint',
    },
  },
  {
    archetypeId: 'learning',
    intentLabels: {
      MAINTAIN: 'Retention Review',
      IMPROVE: 'Skill Building',
      INTENSIVE: 'Exam Prep',
    },
  },
  {
    archetypeId: 'water_intake',
    intentLabels: {
      MAINTAIN: 'Daily Hydration',
      IMPROVE: 'Habit Building',
    },
  },
]

export type IntentReadinessBridge = {
  mapArchetypeIntentLabel(
    archetypeId: ActivityArchetypeId,
    intent: TrainingIntent
  ): string
}

export function createIntentReadinessBridge(): IntentReadinessBridge {
  return {
    mapArchetypeIntentLabel(archetypeId, intent) {
      const mapping = FUTURE_ARCHETYPE_INTENT_MAPPINGS.find(
        (item) => item.archetypeId === archetypeId
      )
      return mapping?.intentLabels[intent] ?? intent
    },
  }
}
