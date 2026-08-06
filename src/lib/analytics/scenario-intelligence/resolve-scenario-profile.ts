import { resolveScenarioClassification } from '@/lib/analytics/classification'
import { scenarioClassificationKey } from '@/lib/analytics/classification/normalize'
import { getScenarioFatigueCost } from '@/lib/analytics/coaching-prescription/fatigue-cost'

import { confidenceField, overallConfidenceFromFields } from './confidence'
import { SOURCE_BASE_CONFIDENCE } from './knowledge-sources'
import { SEED_SCENARIO_PROFILES } from './seed-profiles'
import type {
  RecommendedSessionTypes,
  ScenarioIntelligenceProfile,
  ScenarioMechanicalProfile,
  ScenarioSessionProfile,
} from './types'

function defaultRecommendedSessionTypes(
  fatigue: ReturnType<typeof getScenarioFatigueCost>
): RecommendedSessionTypes {
  const lowFatigue = fatigue === 'LOW'

  return {
    warmup: confidenceField({
      value: lowFatigue,
      confidence: 'low',
      source: 'classification_fallback',
    }),
    maintain: confidenceField({
      value: true,
      confidence: 'low',
      source: 'classification_fallback',
    }),
    improve: confidenceField({
      value: true,
      confidence: 'low',
      source: 'classification_fallback',
    }),
    intensive: confidenceField({
      value: !lowFatigue,
      confidence: 'low',
      source: 'classification_fallback',
    }),
  }
}

function buildFallbackProfile(scenarioName: string): ScenarioIntelligenceProfile {
  const scenarioId = scenarioClassificationKey(scenarioName)
  const classification = resolveScenarioClassification({
    scenarioId: scenarioName,
    scenarioName,
  })
  const fatigue = getScenarioFatigueCost(scenarioName)
  const source = 'classification_fallback' as const
  const baseConfidence = SOURCE_BASE_CONFIDENCE[source]

  const primarySkill = confidenceField({
    value: classification.category,
    confidence: baseConfidence,
    source,
    notes: 'Derived from scenario classification rules.',
  })

  const session: ScenarioSessionProfile = {
    typicalFatigue: confidenceField({
      value: fatigue,
      confidence: 'medium',
      source: 'platform_catalog',
      notes: 'From static prescription fatigue map.',
    }),
  }

  const mechanical: ScenarioMechanicalProfile = {}

  const recommendedSessionTypes = defaultRecommendedSessionTypes(fatigue)

  return {
    scenarioId,
    displayName: scenarioName,
    platform: 'kovaaks',
    aliases: [scenarioName],
    status: 'unknown',
    primarySkill,
    secondarySkills: confidenceField({
      value: [],
      confidence: 'very_low',
      source: 'unknown',
    }),
    mechanical,
    session,
    recommendedSessionTypes,
    trainingTags: confidenceField({
      value: [classification.category],
      confidence: baseConfidence,
      source,
    }),
    crossTrainingSkills: confidenceField({
      value: [],
      confidence: 'very_low',
      source: 'unknown',
    }),
    knownNotes: confidenceField({
      value: ['Profile generated from classification fallback — intelligence pending.'],
      confidence: 'very_low',
      source: 'unknown',
    }),
    overallConfidence: overallConfidenceFromFields([
      primarySkill,
      session.typicalFatigue,
    ]),
    metadataSource: source,
  }
}

/** Resolve intelligence profile for a scenario name (seed registry or fallback). */
export function resolveScenarioProfile(
  scenarioName: string
): ScenarioIntelligenceProfile {
  const key = scenarioClassificationKey(scenarioName)
  const seed = SEED_SCENARIO_PROFILES[key]

  if (seed) {
    return {
      ...seed,
      displayName: scenarioName,
      aliases: [...new Set([scenarioName, ...seed.aliases])],
    }
  }

  return buildFallbackProfile(scenarioName)
}

export function listSeedScenarioIds(): string[] {
  return Object.keys(SEED_SCENARIO_PROFILES)
}
