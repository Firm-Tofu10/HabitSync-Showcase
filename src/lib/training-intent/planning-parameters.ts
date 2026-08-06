import type { IntentPlanningParameters, TrainingIntent } from './types'

const PROFILES: Record<TrainingIntent, IntentPlanningParameters> = {
  WARMUP: {
    volumeBias: 0.55,
    fatigueTolerance: 'low',
    scenarioPreference: 'familiar',
    performanceVarianceBand: 'narrow',
    maxSuggestedRuns: 2,
  },
  IMPROVE: {
    volumeBias: 1,
    fatigueTolerance: 'moderate',
    scenarioPreference: 'weakness_aligned',
    performanceVarianceBand: 'standard',
  },
  MAINTAIN: {
    volumeBias: 0.65,
    fatigueTolerance: 'low',
    scenarioPreference: 'familiar',
    performanceVarianceBand: 'wide',
    maxSuggestedRuns: 2,
  },
  INTENSIVE: {
    volumeBias: 1.35,
    fatigueTolerance: 'high',
    scenarioPreference: 'challenging',
    performanceVarianceBand: 'wide',
  },
}

export function resolveIntentPlanningParameters(
  intent: TrainingIntent
): IntentPlanningParameters {
  return { ...PROFILES[intent] }
}
