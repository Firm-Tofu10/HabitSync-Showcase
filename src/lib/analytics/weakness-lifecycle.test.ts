import { describe, expect, it } from 'vitest'

import type { CategoryTrendSummary, LogDisplayRecord } from './types'
import type { WeaknessFinding } from './weakness-findings'
import { buildWeaknessLifecycle } from './weakness-lifecycle'

function log(
  id: string,
  date: string,
  scenarioName: string,
  score: number
): LogDisplayRecord {
  return {
    logId: id,
    date,
    sessionTimestamp: `${date}T12:00:00.000Z`,
    scenarioId: `scenario-${scenarioName}`,
    scenarioName,
    source: 'kovaaks',
    isImported: true,
    score,
    accuracy: null,
    kills: null,
    misses: null,
  }
}

const trackingWeakness: WeaknessFinding = {
  category: 'tracking',
  score: 80,
  severity: 'high',
  priority: 1,
  types: ['declining'],
  reasons: ['Declining trend'],
  evidence: [],
  lastPlayed: '2026-05-20',
  daysSinceLastPlayed: 10,
  sessionCount: 10,
  scenarioCount: 2,
  recommendationContext: {
    primaryTrendDirection: 'declining',
    scoreTrendDirection: 'declining',
  },
}

describe('buildWeaknessLifecycle', () => {
  it('marks active weaknesses as improving when coaching trend improves', () => {
    const coachingTrend: CategoryTrendSummary = {
      category: 'tracking',
      metricId: 'score',
      metricName: 'Score',
      unit: 'points',
      direction: 'higher_better',
      latestValue: 100,
      lastFiveAverage: 100,
      previousFiveAverage: 90,
      absoluteChange: 10,
      percentChange: 11,
      trendDirection: 'improving',
      sessionSampleCount: 10,
      lastSessionDate: '2026-06-08',
      scenarioCount: 2,
    }

    const records = buildWeaknessLifecycle({
      activeWeaknesses: [trackingWeakness],
      coachingTrendSummaries: [coachingTrend],
      rawTrendSummaries: [coachingTrend],
      stabilizedMetadata: [],
      logs: [log('1', '2026-06-08', 'Ground Tracking', 70000)],
      referenceDate: '2026-06-08',
    })

    expect(records.find((record) => record.category === 'tracking')?.state).toBe(
      'improving'
    )
  })

  it('marks resolved when category is no longer an active weakness and trend recovered', () => {
    const coachingTrend: CategoryTrendSummary = {
      category: 'tracking',
      metricId: 'score',
      metricName: 'Score',
      unit: 'points',
      direction: 'higher_better',
      latestValue: 100,
      lastFiveAverage: 100,
      previousFiveAverage: 90,
      absoluteChange: 10,
      percentChange: 11,
      trendDirection: 'improving',
      sessionSampleCount: 10,
      lastSessionDate: '2026-06-08',
      scenarioCount: 2,
    }
    const rawTrend: CategoryTrendSummary = {
      ...coachingTrend,
      trendDirection: 'declining',
    }

    const records = buildWeaknessLifecycle({
      activeWeaknesses: [],
      coachingTrendSummaries: [coachingTrend],
      rawTrendSummaries: [rawTrend],
      stabilizedMetadata: [
        {
          category: 'tracking',
          rawTrendDirection: 'declining',
          coachingTrendDirection: 'improving',
          confidence: 'medium',
          recentlyPracticed: true,
          suppressDecliningWeakness: true,
          rationale: 'Recovery after practice',
          rawPercentChange: -20,
          coachingPercentChange: 10,
        },
      ],
      logs: [log('1', '2026-06-08', 'Ground Tracking', 70000)],
      referenceDate: '2026-06-08',
    })

    expect(records.find((record) => record.category === 'tracking')?.state).toBe(
      'resolved'
    )
  })
})
