export type {
  CoachingPrescription,
  CoachingPrescriptionPlan,
  FatigueCost,
  PrescribedRecommendation,
} from './types'

export {
  SCENARIO_FATIGUE_COST,
  formatFatigueCostLabel,
  getScenarioFatigueCost,
} from './fatigue-cost'

export {
  LOW_FATIGUE_ACTIVATION_PRESCRIPTION,
  buildPrescriptionForScenario,
  getCategoryDefaultPrescription,
} from './prescription-catalog'

export {
  buildCoachingPrescriptionPlan,
  buildPrescribedRecommendation,
  formatSuggestedVolume,
} from './build-prescriptions'

export { applyPrescriptionModifier } from './apply-prescription-modifier'

export {
  fatigueRank,
  isHighFatigue,
  sequencePrescriptions,
} from './sequence-prescriptions'

/**
 * ## Recommendation flow (Phase 5.6A audit)
 *
 * 1. **Weakness detection** — `detectCategoryWeaknesses()` in `weakness-findings.ts`
 * 2. **Base recommendation generation** — `generatePracticeRecommendations()` in
 *    `practice-recommendations.ts` (scenario selection via `selectScenariosForCategory`)
 * 3. **Grace adjustment** — `applyGraceToRecommendations()` in `practice-grace.ts`
 * 4. **Coaching reconciliation** — `applyCoachingReconciliation()` →
 *    `reconcilePracticeRecommendations()` (unchanged by this layer)
 * 5. **Recommendation translation** — `translateRecommendationsForIntent()` (Phase 6A)
 * 6. **Scenario selection** — `applyScenarioSelection()` (Phase 6B)
 * 7. **Coaching prescription layer** — `buildCoachingPrescriptionPlan()` attaches fatigue
 *    cost, suggested volume, and session sequencing before UI display
 * 8. **UI** — `PracticeRecommendationsView` renders prescribed recommendations
 *
 * Volume and fatigue metadata attach at steps 6–7 — not in weakness or reconciliation.
 */
