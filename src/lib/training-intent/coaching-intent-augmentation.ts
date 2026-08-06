import type { CoachingInsight } from '@/lib/analytics/coaching-insights'
import type { PracticeRecommendation } from '@/lib/analytics/practice-recommendations'
import type { AugmentedCoachNarrative } from '@/lib/human-performance/coaching-augmentation'

import type { IntentPlan } from './intent-planning'
import type { ReadinessProfile, TrainingIntent } from './types'
import { formatReadinessState } from './readiness-modeling'

export type IntentCoachingGuidance = {
  intent: TrainingIntent
  readinessState: string
  readinessScore: number
  priorityFocus: string
  guidanceLines: string[]
}

export type IntentCoachingAugmentationInput = {
  intent: TrainingIntent
  plan: IntentPlan
  readiness: ReadinessProfile
  insights: CoachingInsight[]
  recommendations: PracticeRecommendation[]
}

function pickInsightsForIntent(
  intent: TrainingIntent,
  insights: CoachingInsight[]
): CoachingInsight[] {
  switch (intent) {
    case 'WARMUP':
      return insights.filter((insight) =>
        ['WARMUP_IMPROVING', 'WARMUP_DECLINING', 'CONSISTENCY_IMPROVING'].includes(
          insight.insightType
        )
      )
    case 'MAINTAIN':
      return insights.filter((insight) =>
        ['NEGLECTED_SKILL', 'NEAR_PEAK_SKILL', 'RECOVERING_SKILL'].includes(
          insight.insightType
        )
      )
    case 'INTENSIVE':
      return insights.filter(
        (insight) =>
          insight.insightType === 'DECLINING_SKILL' ||
          insight.insightType === 'MULTI_FACTOR_PRIORITY' ||
          insight.insightType === 'FATIGUE_INCREASING'
      )
    case 'IMPROVE':
    default:
      return insights.filter(
        (insight) =>
          insight.priority === 'high' || insight.priority === 'medium'
      )
  }
}

export function buildIntentCoachingGuidance(
  input: IntentCoachingAugmentationInput
): IntentCoachingGuidance {
  const focusedInsights = pickInsightsForIntent(input.intent, input.insights)
  const guidanceLines = [input.plan.recommendedAction]

  if (input.plan.warnings.length > 0) {
    guidanceLines.push(...input.plan.warnings)
  }

  if (focusedInsights[0]) {
    guidanceLines.push(`Coaching note: ${focusedInsights[0].summary}`)
  }

  const priorityFocus =
    input.intent === 'WARMUP'
      ? 'Readiness and warm-up sequence'
      : input.intent === 'MAINTAIN'
        ? 'Skill retention and neglect prevention'
        : input.intent === 'INTENSIVE'
          ? 'Practice volume with recovery awareness'
          : 'Weaknesses, recommendations, and current form'

  return {
    intent: input.intent,
    readinessState: formatReadinessState(input.readiness.state),
    readinessScore: input.readiness.score,
    priorityFocus,
    guidanceLines,
  }
}

export function enrichNarrativesWithIntent(
  narratives: AugmentedCoachNarrative[],
  guidance: IntentCoachingGuidance
): AugmentedCoachNarrative[] {
  if (narratives.length === 0) return narratives

  const intentPrefix = `Training intent: ${guidance.intent}. Readiness: ${guidance.readinessState} (${guidance.readinessScore}/100). Focus: ${guidance.priorityFocus}.`

  return narratives.map((narrative, index) => {
    if (index !== 0) return narrative
    return {
      ...narrative,
      summary: `${intentPrefix} ${narrative.summary}`,
    }
  })
}
