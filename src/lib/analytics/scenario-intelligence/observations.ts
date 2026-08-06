import { maxConfidence } from './confidence'
import type {
  AppendObservationInput,
  ScenarioIntelligenceContext,
  ScenarioObservation,
} from './types'

/**
 * Append observations to an in-memory intelligence context.
 * Future: persist observations from imports and raise field confidence over time.
 *
 * Phase 6C — updates context metadata only; does not recompute correlations.
 */
export function appendObservation(
  input: AppendObservationInput
): ScenarioIntelligenceContext {
  return applyObservationsToContext({
    context: input.context,
    observations: [input.observation],
  })
}

export function applyObservationsToContext(input: {
  context: ScenarioIntelligenceContext
  observations: ScenarioObservation[]
}): ScenarioIntelligenceContext {
  const observations = [...input.context.observations, ...input.observations]
  const profilesByScenario = { ...input.context.profilesByScenario }

  for (const observation of input.observations) {
    const profile = Object.values(profilesByScenario).find(
      (entry) => entry.scenarioId === observation.scenarioId
    )

    if (profile) {
      profile.overallConfidence = maxConfidence(
        profile.overallConfidence,
        observation.confidenceContribution
      )
    }
  }

  return {
    ...input.context,
    profilesByScenario,
    observations,
    contextNotes: [
      ...input.context.contextNotes,
      `Applied ${input.observations.length} observation(s) — confidence metadata updated.`,
    ],
  }
}
