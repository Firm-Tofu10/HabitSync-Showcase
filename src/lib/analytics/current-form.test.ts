import { describe, expect, it } from 'vitest'

import { computeCategoryTrendSummaries } from './category-trends'
import {
  buildCategoryPerformanceRecords,
  buildCurrentFormOverviewSummary,
  buildPerformanceAnalytics,
  buildScenarioPerformanceRecords,
  classifyFormStatus,
  computePerformanceGapPercent,
  computePercentOfRecentPeak,
  filterSessionsInWindow,
  RECENT_RECORD_WINDOW_DAYS,
} from './current-form'
import { computeScenarioPersonalBests } from './personal-best'
import { computeTrendSummaries } from './trends'
import type { SessionRecord } from './types'
import { buildSessionRecord } from './test-fixtures'

const scoreId = '22222222-2222-4222-8222-222222222222'
const accuracyId = '11111111-1111-4111-8111-111111111111'
const clickingScenarioId = 'scenario-clicking-a'
const trackingScenarioId = 'scenario-tracking'

function session(
  logId: string,
  date: string,
  scenarioId: string,
  scenarioName: string,
  metrics: SessionRecord['metrics']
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

function scoreSession(
  logId: string,
  date: string,
  value: number,
  scenarioId: string,
  scenarioName: string
): SessionRecord {
  return session(logId, date, scenarioId, scenarioName, [
    {
      metricId: scoreId,
      metricName: 'Score',
      unit: 'points',
      direction: 'higher_better',
      value,
    },
  ])
}

function buildScoreSessions(
  prefix: string,
  values: number[],
  startDate: string,
  scenarioId: string,
  scenarioName: string
): SessionRecord[] {
  return values.map((value, index) => {
    const date = new Date(`${startDate}T00:00:00`)
    date.setDate(date.getDate() + index)
    return scoreSession(
      `${prefix}-${index + 1}`,
      date.toISOString().slice(0, 10),
      value,
      scenarioId,
      scenarioName
    )
  })
}

describe('filterSessionsInWindow', () => {
  it('includes sessions within the rolling window', () => {
    const sessions = [
      scoreSession('old', '2026-04-01', 100, clickingScenarioId, 'Tile Frenzy Mini'),
      scoreSession('recent', '2026-05-20', 200, clickingScenarioId, 'Tile Frenzy Mini'),
      scoreSession('future', '2026-06-01', 300, clickingScenarioId, 'Tile Frenzy Mini'),
    ]

    const filtered = filterSessionsInWindow(
      sessions,
      RECENT_RECORD_WINDOW_DAYS,
      '2026-05-30'
    )

    expect(filtered.map((entry) => entry.logId)).toEqual(['recent'])
  })
})

describe('computePerformanceGapPercent', () => {
  it('computes negative gap when current form is below baseline', () => {
    expect(computePerformanceGapPercent(92, 100, 'higher_better')).toBeCloseTo(
      -8,
      5
    )
    expect(computePerformanceGapPercent(95, 96, 'higher_better')).toBeCloseTo(
      -1.041666,
      4
    )
  })

  it('returns null when baseline is zero', () => {
    expect(computePerformanceGapPercent(0, 0, 'lower_better')).toBeNull()
  })

  it('inverts gap for lower_better metrics', () => {
    expect(computePerformanceGapPercent(8, 10, 'lower_better')).toBeCloseTo(
      20,
      5
    )
  })
})

describe('classifyFormStatus', () => {
  it('classifies near peak when within threshold of recent best', () => {
    expect(
      classifyFormStatus({
        currentForm: 95,
        recentBest: 96,
        careerBest: 100,
        trendDirection: 'stable',
        gapVsRecentPercent: -1.04,
        gapVsCareerPercent: -5,
      })
    ).toBe('NEAR_PEAK')
  })

  it('classifies recovering when improving below recent baseline', () => {
    expect(
      classifyFormStatus({
        currentForm: 85,
        recentBest: 96,
        careerBest: 100,
        trendDirection: 'improving',
        gapVsRecentPercent: -11.45,
        gapVsCareerPercent: -15,
      })
    ).toBe('RECOVERING')
  })

  it('classifies below baseline when declining', () => {
    expect(
      classifyFormStatus({
        currentForm: 80,
        recentBest: 96,
        careerBest: 100,
        trendDirection: 'declining',
        gapVsRecentPercent: -16.67,
        gapVsCareerPercent: -20,
      })
    ).toBe('BELOW_BASELINE')
  })
})

describe('buildScenarioPerformanceRecords', () => {
  it('combines career, recent, and current form from trends', () => {
    const sessions = [
      ...buildScoreSessions(
        'old',
        [50_000, 60_000],
        '2026-03-01',
        clickingScenarioId,
        'Tile Frenzy Mini'
      ),
      ...buildScoreSessions(
        'recent',
        [90_000, 95_000, 92_000, 94_000, 93_000],
        '2026-05-01',
        clickingScenarioId,
        'Tile Frenzy Mini'
      ),
    ]

    const trendSummaries = computeTrendSummaries(sessions)
    const records = buildScenarioPerformanceRecords(
      sessions,
      trendSummaries,
      '2026-05-30'
    )

    expect(records).toHaveLength(1)
    expect(records[0]?.careerBest).toBe(95_000)
    expect(records[0]?.recentBest).toBe(95_000)
    expect(records[0]?.currentForm).toBeCloseTo(92_800, 0)
    expect(records[0]?.gapVsRecentPercent).toBeCloseTo(-2.32, 1)
    expect(records[0]?.scopeType).toBe('scenario')
  })

  it('leaves career best unchanged from personal best logic', () => {
    const sessions = buildScoreSessions(
      'career',
      [70_000, 105_353],
      '2026-01-01',
      trackingScenarioId,
      'Smoothbot Tracking'
    )

    const careerBests = computeScenarioPersonalBests(sessions)
    const records = buildScenarioPerformanceRecords(
      sessions,
      computeTrendSummaries(sessions),
      '2026-05-30'
    )

    expect(records[0]?.careerBest).toBe(careerBests[0]?.value)
  })
})

describe('buildCategoryPerformanceRecords', () => {
  it('computes category-level tiers across scenarios in the same category', () => {
    const sessions = [
      ...buildScoreSessions(
        'click-a',
        [80_000, 90_000, 88_000, 91_000, 89_000],
        '2026-05-01',
        clickingScenarioId,
        'Tile Frenzy Mini'
      ),
      scoreSession(
        'click-b',
        '2026-05-15',
        101_332,
        'scenario-clicking-b',
        '1wall6targets TE'
      ),
    ]

    const categoryTrends = computeCategoryTrendSummaries(sessions)
    const records = buildCategoryPerformanceRecords(
      sessions,
      categoryTrends,
      '2026-05-30'
    )

    expect(records.length).toBeGreaterThan(0)
    const clicking = records.find((record) => record.scopeId === 'clicking')
    expect(clicking?.scopeType).toBe('category')
    expect(clicking?.careerBest).toBe(101_332)
    expect(clicking?.recentBest).toBe(101_332)
    expect(clicking?.currentForm).not.toBeNull()
  })
})

describe('buildPerformanceAnalytics', () => {
  it('returns both scenario and category records', () => {
    const sessions = buildScoreSessions(
      'mixed',
      [80_000, 85_000, 90_000, 92_000, 93_000, 94_000],
      '2026-05-01',
      clickingScenarioId,
      'Tile Frenzy Mini'
    )

    const result = buildPerformanceAnalytics({
      sessions,
      trendSummaries: computeTrendSummaries(sessions),
      categoryTrendSummaries: computeCategoryTrendSummaries(sessions),
      referenceDate: '2026-05-30',
    })

    expect(result.scenarioRecords.length).toBeGreaterThan(0)
    expect(result.categoryRecords.length).toBeGreaterThan(0)
  })
})

describe('buildCurrentFormOverviewSummary', () => {
  it('builds percent of recent peak per category using primary metric', () => {
    const sessions = buildScoreSessions(
      'overview',
      [90_000, 92_000, 94_000, 95_000, 96_000],
      '2026-05-01',
      clickingScenarioId,
      'Tile Frenzy Mini'
    )

    const { categoryRecords } = buildPerformanceAnalytics({
      sessions,
      trendSummaries: computeTrendSummaries(sessions),
      categoryTrendSummaries: computeCategoryTrendSummaries(sessions),
      referenceDate: '2026-05-30',
    })

    const summary = buildCurrentFormOverviewSummary(categoryRecords)
    const clicking = summary.find((item) => item.category === 'clicking')

    expect(clicking?.metricName).toBe('Score')
    expect(clicking?.percentOfRecentPeak).not.toBeNull()
  })
})

describe('computePercentOfRecentPeak', () => {
  it('returns ratio of current form to recent best for higher_better metrics', () => {
    expect(computePercentOfRecentPeak(92, 100, 'higher_better')).toBe(92)
  })
})

describe('trend integration', () => {
  it('propagates trend direction into performance records', () => {
    const sessions = buildScoreSessions(
      'trend',
      [70_000, 72_000, 74_000, 76_000, 78_000, 80_000, 82_000, 84_000, 86_000, 88_000],
      '2026-05-01',
      clickingScenarioId,
      'Tile Frenzy Mini'
    )

    const records = buildScenarioPerformanceRecords(
      sessions,
      computeTrendSummaries(sessions),
      '2026-05-30'
    )

    expect(records[0]?.trendDirection).toBe('improving')
    expect(records[0]?.formStatus).toBeTruthy()
  })
})

describe('accuracy career records remain valid', () => {
  it('still surfaces frozen career records alongside changing current form', () => {
    const sessions = [
      session('acc-1', '2026-01-01', clickingScenarioId, 'Tile Frenzy Mini', [
        {
          metricId: accuracyId,
          metricName: 'Accuracy',
          unit: '%',
          direction: 'higher_better',
          value: 100,
        },
      ]),
      ...buildScoreSessions(
        'recent-scores',
        [80, 82, 84, 83, 85],
        '2026-05-01',
        clickingScenarioId,
        'Tile Frenzy Mini'
      ).map((entry) => ({
        ...entry,
        metrics: [
          ...entry.metrics,
          {
            metricId: accuracyId,
            metricName: 'Accuracy',
            unit: '%',
            direction: 'higher_better',
            value: 85,
          },
        ],
      })),
    ]

    const trendSummaries = computeTrendSummaries(sessions)
    const accuracyRecord = buildScenarioPerformanceRecords(
      sessions,
      trendSummaries,
      '2026-05-30'
    ).find((record) => record.metricName === 'Accuracy')

    expect(accuracyRecord?.careerBest).toBe(100)
    expect(accuracyRecord?.currentForm).toBe(85)
    expect(accuracyRecord?.gapVsCareerPercent).toBeCloseTo(-15, 0)
  })
})
