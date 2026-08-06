import { describe, expect, it } from 'vitest'

import type { SessionRecord } from './types'
import { buildSessionRecord } from './test-fixtures'
import {
  computeTrendSummaries,
  formatTrendChange,
  formatTrendDirection,
  formatTrendNumber,
  groupScenarioTrendSummaries,
} from './trends'

const scoreId = '22222222-2222-4222-8222-222222222222'
const missesId = '33333333-3333-4333-8333-333333333333'
const scenarioAId = 'scenario-a'
const scenarioBId = 'scenario-b'

function session(
  logId: string,
  date: string,
  metrics: SessionRecord['metrics'],
  scenarioId = scenarioAId,
  scenarioName = 'Scenario A'
): SessionRecord {
  return buildSessionRecord({
    logId,
    date,
    sessionTimestamp: null,
    scenarioId,
    scenarioName,
    metrics,
  })
}

function scoreMetric(value: number): SessionRecord['metrics'] {
  return [
    {
      metricId: scoreId,
      metricName: 'Score',
      unit: 'points',
      direction: 'higher_better',
      value,
    },
  ]
}

function missesMetric(value: number): SessionRecord['metrics'] {
  return [
    {
      metricId: missesId,
      metricName: 'Misses',
      unit: null,
      direction: 'lower_better',
      value,
    },
  ]
}

describe('computeTrendSummaries', () => {
  it('returns an empty array when there are no sessions', () => {
    expect(computeTrendSummaries([])).toEqual([])
  })

  it('marks trends as insufficient_data when fewer than six sessions exist', () => {
    const sessions = [
      session('log-1', '2026-05-01', scoreMetric(8000)),
      session('log-2', '2026-05-02', scoreMetric(8200)),
      session('log-3', '2026-05-03', scoreMetric(8400)),
    ]

    expect(computeTrendSummaries(sessions)).toEqual([
      {
        scenarioId: scenarioAId,
        scenarioName: 'Scenario A',
        metricId: scoreId,
        metricName: 'Score',
        unit: 'points',
        direction: 'higher_better',
        latestValue: 8400,
        lastFiveAverage: 8200,
        previousFiveAverage: null,
        absoluteChange: null,
        percentChange: null,
        trendDirection: 'insufficient_data',
        sessionSampleCount: 3,
        lastSessionDate: '2026-05-03',
      },
    ])
  })

  it('detects an improving trend for higher_better metrics', () => {
    const sessions = [
      session('log-1', '2026-05-01', scoreMetric(8000)),
      session('log-2', '2026-05-02', scoreMetric(8100)),
      session('log-3', '2026-05-03', scoreMetric(8200)),
      session('log-4', '2026-05-04', scoreMetric(8300)),
      session('log-5', '2026-05-05', scoreMetric(8400)),
      session('log-6', '2026-05-06', scoreMetric(9000)),
      session('log-7', '2026-05-07', scoreMetric(9100)),
      session('log-8', '2026-05-08', scoreMetric(9200)),
      session('log-9', '2026-05-09', scoreMetric(9300)),
      session('log-10', '2026-05-10', scoreMetric(9400)),
      session('log-11', '2026-05-11', scoreMetric(9500)),
    ]

    const summary = computeTrendSummaries(sessions)[0]

    expect(summary.scenarioId).toBe(scenarioAId)
    expect(summary.scenarioName).toBe('Scenario A')
    expect(summary.latestValue).toBe(9500)
    expect(summary.lastFiveAverage).toBe(9300)
    expect(summary.previousFiveAverage).toBe(8400)
    expect(summary.absoluteChange).toBe(900)
    expect(summary.percentChange).toBeCloseTo(10.714285714285714)
    expect(summary.trendDirection).toBe('improving')
  })

  it('detects a declining trend for higher_better metrics', () => {
    const sessions = [
      session('log-1', '2026-05-01', scoreMetric(9500)),
      session('log-2', '2026-05-02', scoreMetric(9400)),
      session('log-3', '2026-05-03', scoreMetric(9300)),
      session('log-4', '2026-05-04', scoreMetric(9200)),
      session('log-5', '2026-05-05', scoreMetric(9100)),
      session('log-6', '2026-05-06', scoreMetric(9000)),
      session('log-7', '2026-05-07', scoreMetric(8500)),
      session('log-8', '2026-05-08', scoreMetric(8400)),
      session('log-9', '2026-05-09', scoreMetric(8300)),
      session('log-10', '2026-05-10', scoreMetric(8200)),
      session('log-11', '2026-05-11', scoreMetric(8100)),
    ]

    expect(computeTrendSummaries(sessions)[0].trendDirection).toBe('declining')
  })

  it('detects an improving trend for lower_better metrics when averages fall', () => {
    const sessions = [
      session('log-1', '2026-05-01', missesMetric(20)),
      session('log-2', '2026-05-02', missesMetric(19)),
      session('log-3', '2026-05-03', missesMetric(18)),
      session('log-4', '2026-05-04', missesMetric(17)),
      session('log-5', '2026-05-05', missesMetric(16)),
      session('log-6', '2026-05-06', missesMetric(12)),
      session('log-7', '2026-05-07', missesMetric(11)),
      session('log-8', '2026-05-08', missesMetric(10)),
      session('log-9', '2026-05-09', missesMetric(9)),
      session('log-10', '2026-05-10', missesMetric(8)),
      session('log-11', '2026-05-11', missesMetric(7)),
    ]

    const summary = computeTrendSummaries(sessions)[0]

    expect(summary.trendDirection).toBe('improving')
    expect(summary.absoluteChange).toBeCloseTo(-7.4)
  })

  it('detects a stable trend when last and previous averages are equal', () => {
    const sessions = [
      session('log-1', '2026-05-01', scoreMetric(9000)),
      session('log-2', '2026-05-02', scoreMetric(9000)),
      session('log-3', '2026-05-03', scoreMetric(9000)),
      session('log-4', '2026-05-04', scoreMetric(9000)),
      session('log-5', '2026-05-05', scoreMetric(9000)),
      session('log-6', '2026-05-06', scoreMetric(9000)),
      session('log-7', '2026-05-07', scoreMetric(9000)),
      session('log-8', '2026-05-08', scoreMetric(9000)),
      session('log-9', '2026-05-09', scoreMetric(9000)),
      session('log-10', '2026-05-10', scoreMetric(9000)),
      session('log-11', '2026-05-11', scoreMetric(9000)),
    ]

    expect(computeTrendSummaries(sessions)[0].trendDirection).toBe('stable')
  })

  it('returns separate summaries for mixed metrics within one scenario', () => {
    const sessions = [
      session('log-1', '2026-05-01', [...scoreMetric(8000), ...missesMetric(20)]),
      session('log-2', '2026-05-02', [...scoreMetric(8100), ...missesMetric(19)]),
      session('log-3', '2026-05-03', [...scoreMetric(8200), ...missesMetric(18)]),
      session('log-4', '2026-05-04', [...scoreMetric(8300), ...missesMetric(17)]),
      session('log-5', '2026-05-05', [...scoreMetric(8400), ...missesMetric(16)]),
      session('log-6', '2026-05-06', [...scoreMetric(9000), ...missesMetric(12)]),
      session('log-7', '2026-05-07', [...scoreMetric(9100), ...missesMetric(11)]),
      session('log-8', '2026-05-08', [...scoreMetric(9200), ...missesMetric(10)]),
      session('log-9', '2026-05-09', [...scoreMetric(9300), ...missesMetric(9)]),
      session('log-10', '2026-05-10', [...scoreMetric(9400), ...missesMetric(8)]),
      session('log-11', '2026-05-11', [...scoreMetric(9500), ...missesMetric(7)]),
    ]

    const summaries = computeTrendSummaries(sessions)

    expect(summaries).toHaveLength(2)
    expect(summaries[0].metricName).toBe('Misses')
    expect(summaries[0].scenarioId).toBe(scenarioAId)
    expect(summaries[0].trendDirection).toBe('improving')
    expect(summaries[1].metricName).toBe('Score')
    expect(summaries[1].scenarioId).toBe(scenarioAId)
    expect(summaries[1].trendDirection).toBe('improving')
  })

  it('keeps separate trend series per scenario for the same metric', () => {
    const tileSessions = Array.from({ length: 11 }, (_, index) =>
      session(
        `log-a${index + 1}`,
        `2026-05-${String(index + 1).padStart(2, '0')}`,
        scoreMetric(1000 + index * 100),
        scenarioAId,
        'Tile Frenzy Mini'
      )
    )
    const trackingSessions = Array.from({ length: 11 }, (_, index) =>
      session(
        `log-b${index + 1}`,
        `2026-05-${String(index + 1).padStart(2, '0')}`,
        scoreMetric(9000 + index * 100),
        scenarioBId,
        'Smooth Tracking'
      )
    )

    const summaries = computeTrendSummaries([...tileSessions, ...trackingSessions])

    expect(summaries).toHaveLength(2)

    const tileFrenzy = summaries.find((s) => s.scenarioName === 'Tile Frenzy Mini')
    const smoothTracking = summaries.find((s) => s.scenarioName === 'Smooth Tracking')

    expect(tileFrenzy?.latestValue).toBe(2000)
    expect(tileFrenzy?.lastFiveAverage).toBe(1800)
    expect(tileFrenzy?.previousFiveAverage).toBe(1300)
    expect(tileFrenzy?.sessionSampleCount).toBe(11)

    expect(smoothTracking?.latestValue).toBe(10000)
    expect(smoothTracking?.lastFiveAverage).toBe(9800)
    expect(smoothTracking?.previousFiveAverage).toBe(9300)
    expect(smoothTracking?.sessionSampleCount).toBe(11)
  })

  it('returns null percent change when the previous average is zero', () => {
    const sessions = [
      session('log-1', '2026-05-01', missesMetric(0)),
      session('log-2', '2026-05-02', missesMetric(0)),
      session('log-3', '2026-05-03', missesMetric(0)),
      session('log-4', '2026-05-04', missesMetric(0)),
      session('log-5', '2026-05-05', missesMetric(0)),
      session('log-6', '2026-05-06', missesMetric(2)),
      session('log-7', '2026-05-07', missesMetric(2)),
      session('log-8', '2026-05-08', missesMetric(2)),
      session('log-9', '2026-05-09', missesMetric(2)),
      session('log-10', '2026-05-10', missesMetric(2)),
    ]

    const summary = computeTrendSummaries(sessions)[0]

    expect(summary.previousFiveAverage).toBe(0)
    expect(summary.absoluteChange).toBe(2)
    expect(summary.percentChange).toBeNull()
    expect(summary.trendDirection).toBe('declining')
  })

  it('ignores non-finite metric values when building trends', () => {
    const sessions = [
      session('log-1', '2026-05-01', scoreMetric(8000)),
      session('log-2', '2026-05-02', scoreMetric(Number.NaN)),
      session('log-3', '2026-05-03', scoreMetric(8200)),
      session('log-4', '2026-05-04', scoreMetric(8300)),
      session('log-5', '2026-05-05', scoreMetric(8400)),
      session('log-6', '2026-05-06', scoreMetric(8500)),
    ]

    expect(computeTrendSummaries(sessions)[0].trendDirection).toBe('insufficient_data')
  })

  it('skips sessions without scenario metadata', () => {
    const sessions = [
      session('log-1', '2026-05-01', scoreMetric(8000)),
      {
        ...session('log-2', '2026-05-02', scoreMetric(8200)),
        scenarioId: null,
        scenarioName: null,
      },
    ]

    expect(computeTrendSummaries(sessions)).toHaveLength(1)
    expect(computeTrendSummaries(sessions)[0].sessionSampleCount).toBe(1)
  })
})

describe('groupScenarioTrendSummaries', () => {
  it('groups trends by scenario and sorts by most recently played', () => {
    const summaries = computeTrendSummaries([
      session('log-a1', '2026-05-01', scoreMetric(8000), scenarioAId, 'Scenario A'),
      session('log-b1', '2026-05-10', scoreMetric(9000), scenarioBId, 'Scenario B'),
    ])

    const groups = groupScenarioTrendSummaries(summaries)

    expect(groups).toHaveLength(2)
    expect(groups[0].scenarioName).toBe('Scenario B')
    expect(groups[0].lastSessionDate).toBe('2026-05-10')
    expect(groups[1].scenarioName).toBe('Scenario A')
  })
})

describe('trend formatting helpers', () => {
  it('formats numbers, changes, and directions for display', () => {
    expect(formatTrendNumber(94.2, '%')).toBe('94.20%')
    expect(formatTrendNumber(null, '%')).toBe('—')
    expect(
      formatTrendChange({
        scenarioId: scenarioAId,
        scenarioName: 'Scenario A',
        metricId: scoreId,
        metricName: 'Score',
        unit: 'points',
        direction: 'higher_better',
        latestValue: 9500,
        lastFiveAverage: 9300,
        previousFiveAverage: 8300,
        absoluteChange: 1000,
        percentChange: 12.048,
        trendDirection: 'improving',
        sessionSampleCount: 11,
        lastSessionDate: '2026-05-11',
      })
    ).toBe('+1000 points (+12.0%)')
    expect(formatTrendDirection('insufficient_data')).toBe('Insufficient data')
  })
})
