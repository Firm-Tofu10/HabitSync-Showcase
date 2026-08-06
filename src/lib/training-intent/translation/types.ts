import type { PracticeRecommendation } from '@/lib/analytics/practice-recommendations'
import type { FatigueCost } from '@/lib/analytics/coaching-prescription/types'
import type { TrainingIntent } from '@/lib/training-intent/types'

/** Adjustments applied when building scenario prescriptions (not weakness scoring). */
export type PrescriptionModifier = {
  runsMinDelta?: number
  runsMaxDelta?: number
  /** Cap displayed / sequenced fatigue tier for this recommendation block. */
  maxFatigueCost?: FatigueCost
}

export type SequencingPreference =
  | 'default'
  | 'prefer_low_fatigue_first'
  | 'allow_consecutive_high'

export type TranslatedRecommendation = {
  recommendation: PracticeRecommendation
  prescriptionModifier: PrescriptionModifier
  translationNote?: string
}

export type RecommendationTranslationInput = {
  intent: TrainingIntent
  recommendations: PracticeRecommendation[]
}

export type RecommendationTranslationPlan = {
  intent: TrainingIntent
  strategyId: string
  translatedRecommendations: TranslatedRecommendation[]
  /** Flat recommendations for consumers that only need practice objects. */
  recommendations: PracticeRecommendation[]
  sequencingPreference: SequencingPreference
  summaryNotes: string[]
}
