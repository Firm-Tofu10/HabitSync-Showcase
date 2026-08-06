import { describe, expect, it } from 'vitest'

import type { LogDisplayRecord } from './types'
import type { WeaknessFinding } from './weakness-findings'
import type { PracticeRecommendation } from './practice-recommendations'
import {
  applyGraceToRecommendations,
  buildPracticeGraceStatuses,
} from './practice-grace'

function log(id: string, date: string, scenarioName: string): LogDisplayRecord {
  return {
    logId: id,
    date,
    sessionTimestamp: `${date}T12:00:00.000Z`,
    scenarioId: `scenario-${scenarioName}`,
    scenarioName,
    source: 'kovaaks',
    isImported: true,
    score: 100,
    accuracy: null,
    kills: null,
    misses: null,
  }
}

const switchingWeakness: WeaknessFinding = {
  category: 'switching',
  score: 50,
  severity: 'medium',
  priority: 1,
  types: ['declining'],
  reasons: ['Declining trend'],
  evidence: [],
  lastPlayed: '2026-06-08',
  daysSinceLastPlayed: 0,
  sessionCount: 10,
  scenarioCount: 2,
  recommendationContext: {
    primaryTrendDirection: 'declining',
    scoreTrendDirection: 'declining',
  },
}

const switchingRecommendation: PracticeRecommendation = {
  category: 'switching',
  priority: 1,
  recommendationScore: 55,
  recommendationType: 'recover',
  reason: 'Switching trend is declining.',
  reasons: ['Declining trend'],
  suggestedScenarios: ['Target Switching 360 Thin'],
  supportingEvidence: [],
  weaknessScore: 50,
  severity: 'medium',
}

describe('practice grace', () => {
  it('detects categories practiced within the grace window', () => {
    const statuses = buildPracticeGraceStatuses({
      logs: [log('1', '2026-06-08', 'Target Switching 360 Thin')],
      referenceDate: '2026-06-08',
    })

    expect(statuses[0]?.withinGraceWindow).toBe(true)
  })

  it('suppresses duplicate recover recommendations for recently practiced categories', () => {
    const recommendations = applyGraceToRecommendations({
      recommendations: [switchingRecommendation],
      graceStatuses: buildPracticeGraceStatuses({
        logs: [log('1', '2026-06-08', 'Target Switching 360 Thin')],
        referenceDate: '2026-06-08',
      }),
      activeWeaknesses: [switchingWeakness],
    })

    expect(recommendations).toHaveLength(0)
  })
})
