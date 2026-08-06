import type {
  RecommendationTranslationInput,
  RecommendationTranslationPlan,
} from '../types'

export type IntentTranslationStrategy = {
  id: string
  translate: (input: RecommendationTranslationInput) => RecommendationTranslationPlan
}
