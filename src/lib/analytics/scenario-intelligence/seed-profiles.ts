import { scenarioClassificationKey } from '@/lib/analytics/classification/normalize'

import { confidenceField } from './confidence'
import type { ScenarioIntelligenceProfile } from './types'

const SEED_DATE = '2026-06-01'

/**
 * Exemplar seed profiles — architecture samples, not exhaustive research.
 * Expand via community packs, imports, and observation pipeline.
 */
export const SEED_SCENARIO_PROFILES: Readonly<
  Record<string, ScenarioIntelligenceProfile>
> = {
  [scenarioClassificationKey('Tile Frenzy Mini')]: {
    scenarioId: scenarioClassificationKey('Tile Frenzy Mini'),
    displayName: 'Tile Frenzy Mini',
    platform: 'kovaaks',
    creator: confidenceField({
      value: 'KovaaK',
      confidence: 'high',
      source: 'platform_catalog',
      revisedAt: SEED_DATE,
    }),
    aliases: ['Tile Frenzy Mini'],
    status: 'active',
    primarySkill: confidenceField({
      value: 'clicking',
      confidence: 'high',
      source: 'platform_catalog',
    }),
    secondarySkills: confidenceField({
      value: ['switching'],
      confidence: 'medium',
      source: 'community_research',
      notes: 'Light target acquisition between clicks.',
    }),
    difficulty: confidenceField({
      value: 2,
      confidence: 'medium',
      source: 'community_research',
    }),
    mechanical: {
      clickingStyle: confidenceField({
        value: 'tile_activation',
        confidence: 'high',
        source: 'community_research',
      }),
      targetSize: confidenceField({
        value: 'medium',
        confidence: 'medium',
        source: 'community_research',
      }),
      targetSpeed: confidenceField({
        value: 'medium',
        confidence: 'medium',
        source: 'community_research',
      }),
      reactionRequirement: confidenceField({
        value: 'medium',
        confidence: 'medium',
        source: 'community_research',
      }),
      staticVsDynamic: confidenceField({
        value: 'dynamic',
        confidence: 'high',
        source: 'platform_catalog',
      }),
      microAdjustments: confidenceField({
        value: 'low',
        confidence: 'medium',
        source: 'community_research',
      }),
    },
    session: {
      typicalFatigue: confidenceField({
        value: 'LOW',
        confidence: 'high',
        source: 'personal_observation',
      }),
      typicalDurationMinutes: confidenceField({
        value: 5,
        confidence: 'low',
        source: 'personal_observation',
      }),
    },
    recommendedSessionTypes: {
      warmup: confidenceField({
        value: true,
        confidence: 'high',
        source: 'personal_observation',
      }),
      maintain: confidenceField({
        value: true,
        confidence: 'high',
        source: 'community_research',
      }),
      improve: confidenceField({
        value: true,
        confidence: 'medium',
        source: 'community_research',
      }),
      intensive: confidenceField({
        value: false,
        confidence: 'medium',
        source: 'community_research',
      }),
    },
    trainingTags: confidenceField({
      value: ['activation', 'confidence', 'low_fatigue'],
      confidence: 'high',
      source: 'personal_observation',
    }),
    crossTrainingSkills: confidenceField({
      value: ['switching'],
      confidence: 'low',
      source: 'community_research',
    }),
    knownNotes: confidenceField({
      value: ['Strong session opener in live HabitSync usage (Jun 2026).'],
      confidence: 'medium',
      source: 'personal_observation',
    }),
    overallConfidence: 'high',
    metadataSource: 'community_research',
  },

  [scenarioClassificationKey('fuglaaXYShortstrafes')]: {
    scenarioId: scenarioClassificationKey('fuglaaXYShortstrafes'),
    displayName: 'fuglaaXYShortstrafes',
    platform: 'kovaaks',
    creator: confidenceField({
      value: 'fugla',
      confidence: 'high',
      source: 'platform_catalog',
      revisedAt: SEED_DATE,
    }),
    aliases: ['fuglaaXYShortstrafes'],
    status: 'active',
    primarySkill: confidenceField({
      value: 'movement',
      confidence: 'very_high',
      source: 'platform_catalog',
    }),
    secondarySkills: confidenceField({
      value: ['tracking'],
      confidence: 'medium',
      source: 'community_research',
    }),
    difficulty: confidenceField({
      value: 4,
      confidence: 'medium',
      source: 'community_research',
    }),
    mechanical: {
      movementRequirement: confidenceField({
        value: 'high',
        confidence: 'high',
        source: 'community_research',
      }),
      horizontalMovement: confidenceField({
        value: true,
        confidence: 'high',
        source: 'platform_catalog',
      }),
      verticalMovement: confidenceField({
        value: true,
        confidence: 'high',
        source: 'platform_catalog',
      }),
      precisionRequirement: confidenceField({
        value: 'medium',
        confidence: 'medium',
        source: 'community_research',
      }),
      smoothnessRequirement: confidenceField({
        value: 'high',
        confidence: 'medium',
        source: 'community_research',
      }),
      staticVsDynamic: confidenceField({
        value: 'dynamic',
        confidence: 'high',
        source: 'platform_catalog',
      }),
    },
    session: {
      typicalFatigue: confidenceField({
        value: 'HIGH',
        confidence: 'high',
        source: 'personal_observation',
      }),
    },
    recommendedSessionTypes: {
      warmup: confidenceField({
        value: false,
        confidence: 'high',
        source: 'personal_observation',
      }),
      maintain: confidenceField({
        value: false,
        confidence: 'medium',
        source: 'community_research',
      }),
      improve: confidenceField({
        value: true,
        confidence: 'high',
        source: 'community_research',
      }),
      intensive: confidenceField({
        value: true,
        confidence: 'medium',
        source: 'community_research',
      }),
    },
    trainingTags: confidenceField({
      value: ['movement', 'high_fatigue', 'strafing'],
      confidence: 'high',
      source: 'community_research',
    }),
    crossTrainingSkills: confidenceField({
      value: ['tracking'],
      confidence: 'medium',
      source: 'community_research',
    }),
    knownNotes: confidenceField({
      value: ['Volume-sensitive — decline observed after extended blocks in live sessions.'],
      confidence: 'medium',
      source: 'personal_observation',
    }),
    overallConfidence: 'high',
    metadataSource: 'community_research',
  },

  [scenarioClassificationKey('Smooth Tracking')]: {
    scenarioId: scenarioClassificationKey('Smooth Tracking'),
    displayName: 'Smooth Tracking',
    platform: 'kovaaks',
    status: 'active',
    aliases: ['Smooth Tracking'],
    primarySkill: confidenceField({
      value: 'tracking',
      confidence: 'very_high',
      source: 'platform_catalog',
    }),
    secondarySkills: confidenceField({
      value: [],
      confidence: 'high',
      source: 'platform_catalog',
    }),
    difficulty: confidenceField({
      value: 4,
      confidence: 'medium',
      source: 'community_research',
    }),
    mechanical: {
      trackingStyle: confidenceField({
        value: 'smooth_horizontal',
        confidence: 'high',
        source: 'community_research',
      }),
      smoothnessRequirement: confidenceField({
        value: 'high',
        confidence: 'high',
        source: 'community_research',
      }),
      horizontalMovement: confidenceField({
        value: true,
        confidence: 'high',
        source: 'platform_catalog',
      }),
      microAdjustments: confidenceField({
        value: 'high',
        confidence: 'medium',
        source: 'community_research',
      }),
      staticVsDynamic: confidenceField({
        value: 'dynamic',
        confidence: 'high',
        source: 'platform_catalog',
      }),
    },
    session: {
      typicalFatigue: confidenceField({
        value: 'HIGH',
        confidence: 'high',
        source: 'personal_observation',
      }),
    },
    recommendedSessionTypes: {
      warmup: confidenceField({
        value: false,
        confidence: 'high',
        source: 'community_research',
      }),
      maintain: confidenceField({
        value: true,
        confidence: 'medium',
        source: 'community_research',
      }),
      improve: confidenceField({
        value: true,
        confidence: 'high',
        source: 'community_research',
      }),
      intensive: confidenceField({
        value: true,
        confidence: 'medium',
        source: 'community_research',
      }),
    },
    trainingTags: confidenceField({
      value: ['tracking', 'smoothness', 'high_fatigue'],
      confidence: 'high',
      source: 'community_research',
    }),
    crossTrainingSkills: confidenceField({
      value: ['movement'],
      confidence: 'low',
      source: 'community_research',
    }),
    knownNotes: confidenceField({
      value: ['Canonical tracking grind scenario — short blocks recommended.'],
      confidence: 'medium',
      source: 'community_research',
    }),
    overallConfidence: 'high',
    metadataSource: 'community_research',
  },
}
