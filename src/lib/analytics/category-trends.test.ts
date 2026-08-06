import { describe, expect, it } from 'vitest'

import {
  buildCategoryActivitySummaries,
  computeCategoryTrendSummaries,
  deriveCategoryTrendStatus,
  groupCategoryTrendSummaries,
} from './category-trends'
import {
  buildCategoryHealthSnapshots,
  getDecliningCategories,
  getImprovingCategories,
  getLowVolumeCategories,
  getNeglectedCategories,
} from './weakness-detection'
import { buildCategoryPerformanceRecords } from './current-form'
import type { SessionRecord } from './types'
import { buildSessionRecord } from './test-fixtures'

const scoreId = '22222222-2222-4222-8222-222222222222'
const clickingScenarioId = 'scenario-clicking-a'
const clickingScenarioBId = 'scenario-clicking-b'
const trackingScenarioId = 'scenario-tracking'
const mixedScenarioId = 'scenario-mixed'
const unknownScenarioId = 'scenario-unknown'

function session(
  logId: string,
  date: string,
  value: number,
  scenarioId: string,
  scenarioName: string
): SessionRecord {
  return buildSessionRecord({
    logId,
    date,
    sessionTimestamp: null,
    scenarioId,
    scenarioName,
    metrics: [
      {
        metricId: scoreId,
        metricName: 'Score',
        unit: 'points',
        direction: 'higher_better',
        value,
      },
    ],
  })
}

function buildScoreSessions(
  prefix: string,
  values: number[],
  scenarioId: string,
  scenarioName: string
): SessionRecord[] {
  return values.map((value, index) =>
    session(
      `${prefix}-${index + 1}`,
      `2026-05-${String(index + 1).padStart(2, '0')}`,
      value,
      scenarioId,
      scenarioName
    )
  )
}

describe('computeCategoryTrendSummaries', () => {
  it('returns an empty array when there are no sessions', () => {
    expect(computeCategoryTrendSummaries([])).toEqual([])
  })

  it('groups sessions by category:metricId using classification', () => {
    const summaries = computeCategoryTrendSummaries([
      ...buildScoreSessions('click', [100, 110], clickingScenarioId, 'Tile Frenzy Mini'),
      ...buildScoreSessions('track', [900, 910], trackingScenarioId, 'Smooth Tracking'),
    ])

    expect(summaries).toHaveLength(2)
    expect(summaries.find((s) => s.category === 'clicking')?.sessionSampleCount).toBe(2)
    expect(summaries.find((s) => s.category === 'tracking')?.sessionSampleCount).toBe(2)
  })

  it('keeps category score trends isolated from other categories', () => {
    const clickingValues = [1000, 1100, 1200, 1300, 1400, 2000, 2100, 2200, 2300, 2400, 2500]
    const trackingValues = [9000, 9100, 9200, 9300, 9400, 9500, 9600, 9700, 9800, 9900, 10000]

    const sessions = [
      ...buildScoreSessions('click-a', clickingValues, clickingScenarioId, 'Tile Frenzy Mini'),
      ...buildScoreSessions('track-a', trackingValues, trackingScenarioId, 'Smooth Tracking'),
    ]

    const clickingTrend = computeCategoryTrendSummaries(sessions).find(
      (summary) => summary.category === 'clicking'
    )
    const trackingTrend = computeCategoryTrendSummaries(sessions).find(
      (summary) => summary.category === 'tracking'
    )

    expect(clickingTrend?.latestValue).toBe(2500)
    expect(clickingTrend?.lastFiveAverage).toBe(2300)
    expect(clickingTrend?.previousFiveAverage).toBe(1400)

    expect(trackingTrend?.latestValue).toBe(10000)
    expect(trackingTrend?.lastFiveAverage).toBe(9800)
    expect(trackingTrend?.previousFiveAverage).toBe(9300)

    expect(clickingTrend?.lastFiveAverage).not.toBe(trackingTrend?.lastFiveAverage)
  })

  it('aggregates multiple scenarios within the same category', () => {
    const sessions = [
      ...buildScoreSessions(
        'click-a',
        [1000, 1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 1900, 2000],
        clickingScenarioId,
        'Tile Frenzy Mini'
      ),
      ...buildScoreSessions(
        'click-b',
        [3000, 3100, 3200, 3300, 3400, 3500, 3600, 3700, 3800, 3900, 4000],
        clickingScenarioBId,
        '1wall6targets TE'
      ),
    ]

    const clickingTrend = computeCategoryTrendSummaries(sessions).find(
      (summary) => summary.category === 'clicking'
    )

    expect(clickingTrend?.sessionSampleCount).toBe(22)
    expect(clickingTrend?.scenarioCount).toBe(2)
    expect(clickingTrend?.latestValue).toBe(4000)
  })

  it('routes mixed scenarios into the mixed category bucket only', () => {
    const summaries = computeCategoryTrendSummaries([
      session('mixed-1', '2026-05-01', 500, mixedScenarioId, 'Movement Clicking Bounce'),
      session('click-1', '2026-05-02', 100, clickingScenarioId, 'Tile Frenzy Mini'),
    ])

    expect(summaries.find((s) => s.category === 'mixed')?.sessionSampleCount).toBe(1)
    expect(summaries.find((s) => s.category === 'clicking')?.sessionSampleCount).toBe(1)
    expect(summaries.find((s) => s.category === 'tracking')).toBeUndefined()
  })

  it('routes unknown scenarios into the unknown category bucket', () => {
    const summaries = computeCategoryTrendSummaries([
      session(
        'unknown-1',
        '2026-05-01',
        42,
        unknownScenarioId,
        'KovaaKs Sandbox Intro Scenario'
      ),
    ])

    expect(summaries).toHaveLength(1)
    expect(summaries[0]?.category).toBe('unknown')
  })
})

describe('groupCategoryTrendSummaries', () => {
  it('sorts categories by most recent activity descending', () => {
    const summaries = computeCategoryTrendSummaries([
      session('click-1', '2026-05-01', 100, clickingScenarioId, 'Tile Frenzy Mini'),
      session('track-1', '2026-05-10', 900, trackingScenarioId, 'Smooth Tracking'),
      session('switch-1', '2026-05-05', 500, 'scenario-switch', 'Target Switching 360 Thin'),
    ])

    const groups = groupCategoryTrendSummaries(summaries)

    expect(groups.map((group) => group.category)).toEqual([
      'tracking',
      'switching',
      'clicking',
    ])
  })

  it('derives category trend status from Score when available', () => {
    const summaries = computeCategoryTrendSummaries(
      buildScoreSessions(
        'track',
        [8000, 8100, 8200, 8300, 8400, 9000, 9100, 9200, 9300, 9400, 9500],
        trackingScenarioId,
        'Smooth Tracking'
      )
    )

    expect(deriveCategoryTrendStatus(summaries)).toBe('improving')
    expect(groupCategoryTrendSummaries(summaries)[0]?.trendStatus).toBe('improving')
  })
})

describe('category analytics foundations', () => {
  it('builds activity summaries for category cards', () => {
    const summaries = computeCategoryTrendSummaries([
      session('track-1', '2026-05-10', 900, trackingScenarioId, 'Smooth Tracking'),
      session('click-1', '2026-05-01', 100, clickingScenarioId, 'Tile Frenzy Mini'),
    ])

    const activity = buildCategoryActivitySummaries(summaries)

    expect(activity[0]?.category).toBe('tracking')
    expect(activity[0]?.lastSessionDate).toBe('2026-05-10')
  })

  it('builds weakness detection snapshots without recommendations', () => {
    const summaries = computeCategoryTrendSummaries(
      buildScoreSessions(
        'track',
        [8000, 8100, 8200, 8300, 8400, 9000, 9100, 9200, 9300, 9400, 9500],
        trackingScenarioId,
        'Smooth Tracking'
      )
    )
    const activity = buildCategoryActivitySummaries(summaries)
    const snapshots = buildCategoryHealthSnapshots(activity, {
      referenceDate: '2026-05-15',
    })

    expect(getImprovingCategories(snapshots)).toHaveLength(1)
    expect(getDecliningCategories(snapshots)).toHaveLength(0)
    expect(getNeglectedCategories(snapshots)).toHaveLength(0)
    expect(getLowVolumeCategories(snapshots)).toHaveLength(0)
  })

  it('maps category trends to performance records', () => {
    const sessions = [
      session('click-1', '2026-05-01', 100, clickingScenarioId, 'Tile Frenzy Mini'),
    ]
    const summaries = computeCategoryTrendSummaries(sessions)
    const records = buildCategoryPerformanceRecords(sessions, summaries, '2026-05-15')

    expect(records[0]?.scopeType).toBe('category')
    expect(records[0]?.scopeId).toBe('clicking')
    expect(records[0]?.currentForm).toBe(100)
  })
})
