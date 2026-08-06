import { TRAINING_INTENT_DEFINITIONS } from './types'
import type {
  IntentPlanningParameters,
  TrainingIntent,
  TrainingIntentEvidence,
  TrainingIntentMetricComponent,
} from './types'

export function buildTrainingIntentEvidence(input: {
  intent: TrainingIntent
  profile: IntentPlanningParameters
  referenceDate: string
  archetypeId: string
  userDeclared: boolean
}): TrainingIntentEvidence {
  const definition = TRAINING_INTENT_DEFINITIONS.find((item) => item.id === input.intent)

  const components: TrainingIntentMetricComponent[] = [
    {
      id: 'volume_bias',
      labelKey: 'training_intent.evidence.volume_bias',
      rawValue: input.profile.volumeBias,
      explanation: `Volume multiplier ${input.profile.volumeBias} for ${input.intent} intent.`,
    },
    {
      id: 'fatigue_tolerance',
      labelKey: 'training_intent.evidence.fatigue_tolerance',
      rawValue: input.profile.fatigueTolerance,
      explanation: `Fatigue tolerance set to ${input.profile.fatigueTolerance}.`,
    },
    {
      id: 'scenario_preference',
      labelKey: 'training_intent.evidence.scenario_preference',
      rawValue: input.profile.scenarioPreference,
      explanation: `Scenario preference: ${input.profile.scenarioPreference}.`,
    },
  ]

  return {
    evaluatedAt: input.referenceDate,
    userDeclared: input.userDeclared,
    components,
    inputsSummary: {
      archetypeId: input.archetypeId,
      intent: input.intent,
      intentLabel: definition?.label ?? input.intent,
      userDeclared: input.userDeclared ? 1 : 0,
      volumeBias: input.profile.volumeBias,
      maxSuggestedRuns: input.profile.maxSuggestedRuns ?? null,
    },
  }
}
