/**
 * Scenario classification (compute-on-read).
 *
 * Future analytics enabled by this layer:
 * - Category Trends: group sessions by categoryId:metricId
 * - Current Form: roll up scenario form scores within a category
 * - Weakness Detection: rank categories by declining trends + low volume
 * - Coaching Recommendations: compare category trend directions
 *
 * User overrides will plug into resolveScenarioClassification before curated lookup.
 */
export type {
  ClassificationSource,
  ScenarioCategory,
  ScenarioClassification,
} from './types'
export {
  CURATED_IMPORTED_SCENARIO_NAMES,
  CURATED_SCENARIO_CATEGORIES,
  lookupCuratedCategory,
} from './curated-map'
export {
  classifyScenarioByKeywords,
  classifyScenarioByRules,
} from './rules'
export {
  buildScenarioClassificationIndex,
  classifyScenariosAtRuntime,
  resolveScenarioClassification,
} from './resolve'
export {
  formatScenarioCategoryLabel,
  getScenarioCategoryColor,
  isDisplayableScenarioCategory,
} from './format'
