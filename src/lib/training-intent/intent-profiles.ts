import type { ActivityArchetypeId } from '@/lib/archetypes/types'
import { DEFAULT_ACTIVITY_ARCHETYPE_ID } from '@/lib/archetypes/registry'

import type { TrainingIntent, TrainingIntentProfile } from './types'

const AIM_TRAINING_INTENTS: TrainingIntent[] = [
  'WARMUP',
  'IMPROVE',
  'MAINTAIN',
  'INTENSIVE',
]

const PREVIEW_ARCHETYPE_INTENTS: TrainingIntent[] = ['IMPROVE', 'MAINTAIN']

const PROFILES: Record<ActivityArchetypeId, TrainingIntentProfile> = {
  aim_training: {
    archetypeId: 'aim_training',
    supportedIntents: AIM_TRAINING_INTENTS,
    defaultIntent: 'IMPROVE',
  },
  running: {
    archetypeId: 'running',
    supportedIntents: PREVIEW_ARCHETYPE_INTENTS,
    defaultIntent: 'MAINTAIN',
    intentAliases: {
      WARMUP: 'Race Preparation',
      MAINTAIN: 'Maintenance',
      IMPROVE: 'Build Phase',
      INTENSIVE: 'Peak Block',
    },
  },
  weightlifting: {
    archetypeId: 'weightlifting',
    supportedIntents: PREVIEW_ARCHETYPE_INTENTS,
    defaultIntent: 'IMPROVE',
  },
  reading: {
    archetypeId: 'reading',
    supportedIntents: PREVIEW_ARCHETYPE_INTENTS,
    defaultIntent: 'MAINTAIN',
    intentAliases: {
      MAINTAIN: 'Retention',
      IMPROVE: 'Deep Improvement',
    },
  },
  learning: {
    archetypeId: 'learning',
    supportedIntents: ['MAINTAIN', 'IMPROVE', 'INTENSIVE'],
    defaultIntent: 'IMPROVE',
    intentAliases: {
      MAINTAIN: 'Protect Consistency',
      IMPROVE: 'Target Weak Topics',
      INTENSIVE: 'High-Volume Sprint',
    },
  },
  water_intake: {
    archetypeId: 'water_intake',
    supportedIntents: ['MAINTAIN', 'IMPROVE'],
    defaultIntent: 'MAINTAIN',
    intentAliases: {
      MAINTAIN: 'Stay Hydrated',
      IMPROVE: 'Build Consistency',
    },
  },
  sleep: {
    archetypeId: 'sleep',
    supportedIntents: ['MAINTAIN', 'IMPROVE'],
    defaultIntent: 'MAINTAIN',
    intentAliases: {
      MAINTAIN: 'Protect Routine',
      IMPROVE: 'Extend Duration',
    },
  },
  custom: {
    archetypeId: 'custom',
    supportedIntents: AIM_TRAINING_INTENTS,
    defaultIntent: 'IMPROVE',
  },
}

export function getTrainingIntentProfile(
  archetypeId: ActivityArchetypeId | string | null | undefined
): TrainingIntentProfile {
  if (archetypeId && archetypeId in PROFILES) {
    return PROFILES[archetypeId as ActivityArchetypeId]
  }
  return PROFILES[DEFAULT_ACTIVITY_ARCHETYPE_ID]
}
