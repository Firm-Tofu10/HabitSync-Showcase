import { describe, expect, it } from 'vitest'

import type { CategoryTrendSummary, LogDisplayRecord } from './types'
import { buildCoachingTrendSummaries } from './trend-stabilization'

function log(
  id: string,
  date: string,
  scenarioId: string,
  scenarioName: string,
  score: number
): LogDisplayRecord {
  return {
    logId: id,
    date,
    sessionTimestamp: `${date}T12:00:00.000Z`,
    scenarioId,
    scenarioName,
    source: 'kovaaks',
    isImported: true,
    score,
    accuracy: null,
    kills: null,
    misses: null,
  }
}

const clickingTrend: CategoryTrendSummary = {
  category: 'clicking',
  metricId: 'score',
  metricName: 'Score',
  unit: 'points',
  direction: 'higher_better',
  latestValue: 90,
  lastFiveAverage: 90,
  previousFiveAverage: 120,
  absoluteChange: -30,
  percentChange: -25,
  trendDirection: 'declining',
  sessionSampleCount: 20,
  lastSessionDate: '2026-06-08',
  scenarioCount: 2,
}

describe('buildCoachingTrendSummaries', () => {
  it('suppresses raw declining weakness after recent improving practice block', () => {
    const logs = [
      log('1', '2026-06-07', 'scenario-a', 'Tile Frenzy Mini', 80),
      log('2', '2026-06-07', 'scenario-a', 'Tile Frenzy Mini', 85),
      log('3', '2026-06-08', 'scenario-a', 'Tile Frenzy Mini', 90),
      log('4', '2026-06-08', 'scenario-a', 'Tile Frenzy Mini', 95),
      log('5', '2026-06-08', 'scenario-a', 'Tile Frenzy Mini', 100),
    ]

    const { summaries, metadata } = buildCoachingTrendSummaries({
      rawSummaries: [clickingTrend],
      logs,
      referenceDate: '2026-06-08',
    })

    expect(summaries[0]?.trendDirection).not.toBe('declining')
    expect(metadata[0]?.suppressDecliningWeakness).toBe(true)
    expect(metadata[0]?.recentlyPracticed).toBe(true)
  })

  it('preserves neglect signals for inactive categories', () => {
    const movementTrend: CategoryTrendSummary = {
      ...clickingTrend,
      category: 'movement',
      trendDirection: 'declining',
      lastSessionDate: '2026-05-01',
    }

    const { metadata } = buildCoachingTrendSummaries({
      rawSummaries: [movementTrend],
      logs: [],
      referenceDate: '2026-06-08',
    })

    expect(metadata[0]?.coachingTrendDirection).toBe('declining')
    expect(metadata[0]?.suppressDecliningWeakness).toBe(false)
  })
})
