import { describe, expect, it } from 'vitest'

import type { CoachNarrative } from '@/lib/analytics/ai-coaching'
import type { CoachingInsight } from '@/lib/analytics/coaching-insights'

import {
  buildCoachingAttributionSupplements,
  enrichCoachNarratives,
} from './coaching-augmentation'
import type { PerformanceAttribution } from './performance-attribution'

const insight: CoachingInsight = {
  insightId: 'insight:tracking:1',
  insightType: 'DECLINING_SKILL',
  category: 'tracking',
  priority: 'high',
  severity: 'high',
  title: 'Declining',
  summary: 'Tracking declined.',
  evidence: [],
  recommendationIds: [],
  weaknessIds: [],
  formStatus: null,
  trendDirection: 'declining',
  score: 80,
  generatedAt: '2026-06-06',
}

const attribution: PerformanceAttribution = {
  attributionId: 'attribution:insight:tracking:1',
  category: 'tracking',
  direction: 'declined',
  summary: 'Possible factors',
  factors: [
    {
      factorId: 'recent_break',
      label: 'Recent break in training',
      description: 'May be associated with regression.',
      confidence: 'medium',
      evidence: ['Gap detected'],
    },
  ],
  disclaimer: 'Not confirmed causes.',
  generatedAt: '2026-06-06',
}

const narrative: CoachNarrative = {
  narrativeId: 'narrative:insight:tracking:1',
  category: 'tracking',
  title: 'Declining',
  summary: 'Tracking declined.',
  explanation: 'Core coaching explanation.',
  supportingEvidence: [],
  recommendationSummary: 'Practice tracking.',
  confidence: 'MEDIUM',
  generatedAt: '2026-06-06',
}

describe('coaching augmentation', () => {
  it('builds supplements without altering insights', () => {
    const supplements = buildCoachingAttributionSupplements([insight], [attribution])
    expect(supplements).toHaveLength(1)
    expect(supplements[0]?.possibleContributors).toContain('Recent break in training')
    expect(insight.summary).toBe('Tracking declined.')
  })

  it('appends attribution to narratives', () => {
    const enriched = enrichCoachNarratives([narrative], [attribution])
    expect(enriched[0]?.explanation).toContain('Possible contributing factors')
    expect(enriched[0]?.attributionSupplement?.confidence).toBe('medium')
  })
})
