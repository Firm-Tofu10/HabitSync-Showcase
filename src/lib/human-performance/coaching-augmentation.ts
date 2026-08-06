import type { CoachNarrative } from '@/lib/analytics/ai-coaching'
import type { CoachingInsight } from '@/lib/analytics/coaching-insights'

import type { PerformanceAttribution } from './performance-attribution'
import type { AttributionConfidence } from './types'

export type CoachingAttributionSupplement = {
  insightId: string
  category: CoachingInsight['category']
  possibleContributors: string[]
  confidence: AttributionConfidence
  disclaimer: string
}

export type AugmentedCoachNarrative = CoachNarrative & {
  attributionSupplement: CoachingAttributionSupplement | null
}

function mapAttributionToSupplement(
  attribution: PerformanceAttribution
): CoachingAttributionSupplement {
  const confidenceRank = attribution.factors.map((factor) => factor.confidence)
  const confidence: AttributionConfidence = confidenceRank.includes('high')
    ? 'high'
    : confidenceRank.includes('medium')
      ? 'medium'
      : 'low'

  return {
    insightId: attribution.attributionId.replace('attribution:', ''),
    category: attribution.category === 'global' ? 'clicking' : attribution.category,
    possibleContributors: attribution.factors.map((factor) => factor.label),
    confidence,
    disclaimer: attribution.disclaimer,
  }
}

/**
 * Augment coaching outputs with probabilistic attribution.
 * Does not modify insight scores, priorities, or core coaching logic.
 */
export function buildCoachingAttributionSupplements(
  insights: CoachingInsight[],
  attributions: PerformanceAttribution[]
): CoachingAttributionSupplement[] {
  const attributionByInsight = new Map(
    attributions.map((attribution) => [
      attribution.attributionId.replace('attribution:', ''),
      attribution,
    ])
  )

  return insights
    .map((insight) => {
      const attribution = attributionByInsight.get(insight.insightId)
      if (!attribution) return null
      return {
        ...mapAttributionToSupplement(attribution),
        insightId: insight.insightId,
        category: insight.category,
      }
    })
    .filter((item): item is CoachingAttributionSupplement => item !== null)
}

export function enrichCoachNarratives(
  narratives: CoachNarrative[],
  attributions: PerformanceAttribution[]
): AugmentedCoachNarrative[] {
  const attributionByNarrative = new Map(
    attributions.map((attribution) => [
      `narrative:${attribution.attributionId.replace('attribution:', '')}`,
      attribution,
    ])
  )

  return narratives.map((narrative) => {
    const attribution = attributionByNarrative.get(narrative.narrativeId)
    if (!attribution) {
      return { ...narrative, attributionSupplement: null }
    }

    const supplement = mapAttributionToSupplement(attribution)
    const contributorText = supplement.possibleContributors.join('; ')

    return {
      ...narrative,
      explanation: `${narrative.explanation} Possible contributing factors (not confirmed causes): ${contributorText}. Confidence: ${supplement.confidence}.`,
      attributionSupplement: {
        ...supplement,
        insightId: narrative.narrativeId.replace('narrative:', ''),
        category: narrative.category,
      },
    }
  })
}

export function formatAttributionAppendix(
  supplement: CoachingAttributionSupplement
): string {
  if (supplement.possibleContributors.length === 0) return ''
  return `Possible contributing factors: ${supplement.possibleContributors.join(', ')}. Confidence: ${supplement.confidence}. ${supplement.disclaimer}`
}
