export {
  attributeScenario,
  isNormalizedWeightMap,
  normalizeWeights,
  sumWeights,
  FALLBACK_ATTRIBUTION,
  WEIGHT_SUM_EPSILON,
} from '@/lib/analytics-v2/attribution/attribution-engine'

export {
  SCENARIO_CATEGORY_WEIGHTS,
  WEIGHTED_SCENARIO_OVERRIDES,
} from '@/lib/analytics-v2/attribution/category-weights'

export type {
  AttributionSource,
  CategoryWeightMap,
  ScenarioAttribution,
} from '@/lib/analytics-v2/attribution/types'
