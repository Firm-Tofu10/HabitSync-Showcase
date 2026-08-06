import type { ScenarioCategory } from '@/lib/analytics/classification/types'
import type { CoachingInsight } from './coaching-insights'
import type { EvaluationDashboard } from './evaluation-framework'
import type { PracticeRecommendation } from './practice-recommendations'
import type { WeaknessEvidence } from './weakness-findings'

export type CoachingStyle = 'DIRECT' | 'SUPPORTIVE' | 'ANALYTICAL'
export type NarrativeConfidence = 'HIGH' | 'MEDIUM' | 'LOW'

export type CoachNarrative = {
  narrativeId: string
  category: ScenarioCategory
  title: string
  summary: string
  explanation: string
  supportingEvidence: WeaknessEvidence[]
  recommendationSummary: string
  confidence: NarrativeConfidence
  generatedAt: string
}

export type AICoachingInput = {
  insights: CoachingInsight[]
  recommendations: PracticeRecommendation[]
  evaluationDashboard: EvaluationDashboard
  style?: CoachingStyle
  referenceDate?: string
}

function pickRecommendation(
  recommendations: PracticeRecommendation[],
  category: ScenarioCategory
): PracticeRecommendation | null {
  return recommendations.find((recommendation) => recommendation.category === category) ?? null
}

function classifyConfidence(input: {
  evidenceCount: number
  hasRecommendation: boolean
  hasTrendSignal: boolean
  hasEvaluationSignal: boolean
}): NarrativeConfidence {
  const score =
    (input.evidenceCount >= 3 ? 1 : 0) +
    (input.hasRecommendation ? 1 : 0) +
    (input.hasTrendSignal ? 1 : 0) +
    (input.hasEvaluationSignal ? 1 : 0)
  if (score >= 3) return 'HIGH'
  if (score >= 2) return 'MEDIUM'
  return 'LOW'
}

function buildRecommendationSummary(recommendation: PracticeRecommendation | null): string {
  if (!recommendation || recommendation.suggestedScenarios.length === 0) {
    return 'No specific scenario recommendations are currently available.'
  }
  return recommendation.suggestedScenarios.join(' | ')
}

function baseSummary(
  insight: CoachingInsight,
  recommendation: PracticeRecommendation | null
): string {
  if (recommendation?.suggestedScenarios.length) {
    return `${insight.summary} Recommended focus: ${recommendation.suggestedScenarios.join(', ')}.`
  }
  return insight.summary
}

function explanationByStyle(input: {
  style: CoachingStyle
  insight: CoachingInsight
  recommendation: PracticeRecommendation | null
  evaluation: EvaluationDashboard
}): string {
  const { insight, recommendation, evaluation } = input
  const followThrough = evaluation.recommendationOutcomes.find(
    (outcome) => outcome.category === insight.category
  )
  const resolution = evaluation.weaknessResolutions.find(
    (item) => item.category === insight.category
  )
  const followText = followThrough
    ? followThrough.followThrough.followThroughDetected
      ? 'Recent practice in this category is detected after recommendations were issued.'
      : 'Recent follow-through in this category is not yet detected after recommendations were issued.'
    : 'No follow-through measurement is available for this category yet.'
  const resolutionText = resolution
    ? resolution.resolved
      ? 'The latest weakness state appears resolved based on current trend status.'
      : 'The latest weakness state does not appear resolved yet based on current trend status.'
    : 'Weakness resolution status is currently unavailable.'
  const recommendationText =
    recommendation && recommendation.suggestedScenarios.length > 0
      ? `Current recommended focus includes: ${recommendation.suggestedScenarios.join(', ')}.`
      : 'No scenario-level recommendation list is available for this category right now.'

  const analytical = `${insight.summary} ${recommendationText} ${followText} ${resolutionText}`
  const direct = `${insight.title}. ${recommendationText} ${followText}`
  const supportive = `${insight.summary} Continue focusing on evidence-backed practice in this category. ${recommendationText} ${followText}`

  if (input.style === 'DIRECT') return direct
  if (input.style === 'SUPPORTIVE') return supportive
  return analytical
}

export function generateCoachNarratives(input: AICoachingInput): CoachNarrative[] {
  const generatedAt = input.referenceDate ?? new Date().toISOString()
  const style = input.style ?? 'ANALYTICAL'

  return input.insights.map((insight) => {
    const recommendation = pickRecommendation(input.recommendations, insight.category)
    const hasEvaluationSignal = input.evaluationDashboard.insightOutcomes.some(
      (outcome) => outcome.insightId === insight.insightId
    )
    const confidence = classifyConfidence({
      evidenceCount: insight.evidence.length,
      hasRecommendation: Boolean(recommendation),
      hasTrendSignal: insight.trendDirection !== null,
      hasEvaluationSignal,
    })

    return {
      narrativeId: `narrative:${insight.insightId}`,
      category: insight.category,
      title: insight.title,
      summary: baseSummary(insight, recommendation),
      explanation: explanationByStyle({
        style,
        insight,
        recommendation,
        evaluation: input.evaluationDashboard,
      }),
      supportingEvidence: insight.evidence,
      recommendationSummary: buildRecommendationSummary(recommendation),
      confidence,
      generatedAt,
    } satisfies CoachNarrative
  })
}
