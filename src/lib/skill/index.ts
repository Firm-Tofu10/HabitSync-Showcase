/**
 * Skill Engine — long-term capability vs personal ceiling.
 * Spec: docs/architecture/system-specifications/skill.md
 */
export {
  SKILL_ENGINE_VERSION,
  type SkillBalance,
  type SkillRating,
  type SkillRatingComponents,
  type CategorySkillRecord,
  type SkillEvaluationContext,
  type SkillCapabilityEvent,
  type CategoryFormPercentInput,
  type CategoryTrendInput,
  type HabitSkillSignals,
  type SkillMetricComponent,
  type SkillEvidence,
  type SkillResult,
  type CategoryStatistics,
} from './types'

export { percentOfBest } from './percent'

export {
  attributeScenario,
  isNormalizedWeightMap,
  normalizeWeights,
  sumWeights,
  FALLBACK_ATTRIBUTION,
  WEIGHT_SUM_EPSILON,
  SCENARIO_CATEGORY_WEIGHTS,
  WEIGHTED_SCENARIO_OVERRIDES,
} from './attribution'

export type {
  AttributionSource,
  CategoryWeightMap,
  ScenarioAttribution,
} from './attribution'

export {
  sessionsToCapabilityEvents,
  aggregateCapabilityFromEvents,
  filterDisplayableAggregates,
  isDisplayableSkillCategory,
  PRIMARY_SKILL_METRICS,
} from './aggregate'

export {
  computeSampleConfidence,
  computeSkillRating,
  CONFIDENCE_SATURATION_SESSIONS,
  RELIABILITY_FLOOR,
  SKILL_RATING_WEIGHTS,
} from './rating'

export type { SkillRatingInput } from '@/lib/analytics-v2/skill-rating/skill-rating'

export {
  resolveSkillBalance,
  resolveDominantCategory,
  resolveAggregateConfidence,
  SPECIALIZED_SPREAD_THRESHOLD,
} from './balance'

export { buildSkillEvidence } from './evidence'

export { evaluateSkill, emptySkillResult } from './evaluate'

export {
  evaluateAimTrainingSkill,
  buildAimSkillFromSessions,
  currentFormPercentFromPerformanceRecord,
  mapPerformanceFormPercents,
} from './adapters/aim'

export type { AimSkillAdapterInput } from './adapters/aim'

export { skillResultToCategoryStatistics } from './legacy-shim'
