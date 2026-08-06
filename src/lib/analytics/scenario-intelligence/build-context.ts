import type { RecommendationTranslationPlan } from '@/lib/analytics/recommendation-translation/types'

import { resolveScenarioProfile } from './resolve-scenario-profile'
import { applyObservationsToContext } from './observations'
import type {
  BuildScenarioIntelligenceInput,
  ScenarioIntelligenceContext,
  ScenarioIntelligenceProfile,
  ScenarioObservation,
} from './types'

function uniqueScenarioNames(names: string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []

  for (const name of names) {
    const trimmed = name.trim()
    if (!trimmed || seen.has(trimmed)) continue
    seen.add(trimmed)
    result.push(trimmed)
  }

  return result
}

function collectScenarioNamesFromTranslation(
  translationPlan: RecommendationTranslationPlan
): string[] {
  const names: string[] = []

  for (const translated of translationPlan.translatedRecommendations) {
    names.push(...translated.recommendation.suggestedScenarios)
  }

  return names
}

/**
 * Build intelligence context for scenarios referenced in the coaching pipeline.
 * Does not recommend scenarios — only resolves knowledge profiles.
 */
export function buildScenarioIntelligenceContext(
  input: BuildScenarioIntelligenceInput
): ScenarioIntelligenceContext {
  const names = uniqueScenarioNames(input.scenarioNames)
  const profilesByScenario: Record<string, ScenarioIntelligenceProfile> = {}

  for (const name of names) {
    profilesByScenario[name] = resolveScenarioProfile(name)
  }

  let context: ScenarioIntelligenceContext = {
    contextId: `intel-${names.length}-scenarios`,
    profilesByScenario,
    observations: [],
    contextNotes: [
      `Resolved ${names.length} scenario profile(s).`,
      'Phase 6C — knowledge layer only; selection logic unchanged.',
    ],
  }

  if (input.observations && input.observations.length > 0) {
    context = applyObservationsToContext({
      context,
      observations: input.observations,
    })
  }

  return context
}

export function buildScenarioIntelligenceFromTranslation(
  translationPlan: RecommendationTranslationPlan,
  observations?: ScenarioObservation[]
): ScenarioIntelligenceContext {
  return buildScenarioIntelligenceContext({
    scenarioNames: collectScenarioNamesFromTranslation(translationPlan),
    observations,
  })
}

export function getProfileForScenario(
  context: ScenarioIntelligenceContext,
  scenarioName: string
): ScenarioIntelligenceProfile {
  return (
    context.profilesByScenario[scenarioName] ?? resolveScenarioProfile(scenarioName)
  )
}
