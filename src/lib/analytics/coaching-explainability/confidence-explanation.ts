import type { KnowledgeConfidenceLevel } from '@/lib/analytics/scenario-intelligence/types'
import type { ScenarioIntelligenceProfile } from '@/lib/analytics/scenario-intelligence/types'

import type { CoachingReason } from './types'

const CONFIDENCE_LABEL: Record<KnowledgeConfidenceLevel, string> = {
  very_low: 'Very Low',
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  very_high: 'Very High',
}

export function formatConfidenceLevel(level: KnowledgeConfidenceLevel): string {
  return CONFIDENCE_LABEL[level]
}

export function buildConfidenceSummary(
  profile: ScenarioIntelligenceProfile | undefined
): { summary?: string; reasons: CoachingReason[]; futureNotes: string[] } {
  if (!profile) {
    return {
      summary: 'Confidence: Low (scenario profile not resolved).',
      reasons: [
        {
          type: 'confidence',
          text: 'Scenario intelligence profile unavailable — using prescription defaults.',
        },
      ],
      futureNotes: ['Richer scenario profiles will improve confidence labeling.'],
    }
  }

  const label = formatConfidenceLevel(profile.overallConfidence)
  const forming =
    profile.metadataSource === 'classification_fallback' ||
    profile.overallConfidence === 'very_low' ||
    profile.overallConfidence === 'low'

  const summary = forming
    ? `Confidence: ${label} (baseline still forming).`
    : `Confidence: ${label} (${profile.metadataSource.replace(/_/g, ' ')}).`

  const reasons: CoachingReason[] = [
    {
      type: 'confidence',
      text: summary,
      evidence: profile.knownNotes.value.slice(0, 2),
    },
  ]

  const futureNotes: string[] = []
  if (forming) {
    futureNotes.push('More imported sessions will strengthen scenario and category baselines.')
  }
  if (profile.knownNotes.value.length > 0) {
    futureNotes.push('See scenario intelligence notes for additional context.')
  }

  return { summary, reasons, futureNotes }
}

export function buildAlternativeConfidenceReason(
  alternativeCount: number
): CoachingReason | null {
  if (alternativeCount <= 0) {
    return null
  }

  return {
    type: 'alternative',
    text: `${alternativeCount} alternative scenario(s) available in the category pool.`,
  }
}
