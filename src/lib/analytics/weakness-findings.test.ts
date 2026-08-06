import { describe, expect, it } from 'vitest'

import {
  buildCategoryActivitySummaries,
  computeCategoryTrendSummaries,
} from './category-trends'
import type { CategoryActivitySummary, SessionRecord } from './types'
import { buildSessionRecord } from './test-fixtures'
import {
  WEAKNESS_MINIMUM_SCORE,
  WEAKNESS_SCORE_WEIGHTS,
  buildWeaknessRecommendationSeed,
  detectCategoryWeaknesses,
  getTopWeaknesses,
} from './weakness-findings'
import { buildCategoryHealthSnapshots } from './weakness-detection'

const scoreId = '22222222-2222-4222-8222-222222222222'
const clickingScenarioId = 'scenario-clicking'
const trackingScenarioId = 'scenario-tracking'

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

function activitySummary(
  category: CategoryActivitySummary['category'],
  overrides: Partial<CategoryActivitySummary> = {}
): CategoryActivitySummary {
  return {
    category,
    scenarioCount: 1,
    sessionSampleCount: 11,
    lastSessionDate: '2026-05-11',
    trendStatus: 'stable',
    ...overrides,
  }
}

describe('detectCategoryWeaknesses', () => {
  it('detects a declining category weakness', () => {
    const summaries = computeCategoryTrendSummaries(
      buildScoreSessions(
        'track',
        [9500, 9400, 9300, 9200, 9100, 9000, 8500, 8400, 8300, 8200, 8100],
        trackingScenarioId,
        'Smooth Tracking'
      )
    )

    const findings = detectCategoryWeaknesses(summaries, {
      referenceDate: '2026-05-15',
    })

    expect(findings).toHaveLength(1)
    expect(findings[0]?.category).toBe('tracking')
    expect(findings[0]?.types).toContain('declining')
    expect(findings[0]?.score).toBeGreaterThanOrEqual(
      WEAKNESS_SCORE_WEIGHTS.declining
    )
    expect(findings[0]?.reasons).toContain('Declining trend')
  })

  it('detects a neglected category weakness', () => {
    const snapshots = buildCategoryHealthSnapshots(
      [
        activitySummary('clicking', {
          lastSessionDate: '2026-04-01',
          trendStatus: 'stable',
        }),
      ],
      { referenceDate: '2026-05-15', neglectedAfterDays: 14 }
    )

    const summaries = computeCategoryTrendSummaries([
      session('click-1', '2026-04-01', 100, clickingScenarioId, 'Tile Frenzy Mini'),
    ])

    const findings = detectCategoryWeaknesses(summaries, {
      referenceDate: '2026-05-15',
      neglectedAfterDays: 14,
    })

    expect(findings.some((finding) => finding.category === 'clicking')).toBe(true)
    const clicking = findings.find((finding) => finding.category === 'clicking')
    expect(clicking?.types).toContain('neglected')
    expect(clicking?.score).toBeGreaterThanOrEqual(WEAKNESS_SCORE_WEIGHTS.neglected)
    expect(clicking?.reasons.some((reason) => reason.includes('Not practiced'))).toBe(
      true
    )
    expect(snapshots[0]?.flags).toContain('neglected')
  })

  it('detects a low-volume category weakness', () => {
    const summaries = computeCategoryTrendSummaries([
      session('track-1', '2026-05-10', 900, trackingScenarioId, 'Smooth Tracking'),
      session('track-2', '2026-05-11', 910, trackingScenarioId, 'Smooth Tracking'),
    ])

    const findings = detectCategoryWeaknesses(summaries, {
      referenceDate: '2026-05-15',
      lowVolumeSessionThreshold: 6,
    })

    expect(findings.some((finding) => finding.category === 'tracking')).toBe(true)
    const tracking = findings.find((finding) => finding.category === 'tracking')
    expect(tracking?.types).toContain('low_volume')
    expect(tracking?.reasons).toContain('Low session volume')
  })

  it('combines multiple factors into multi_factor scoring', () => {
    const summaries = computeCategoryTrendSummaries(
      buildScoreSessions(
        'track',
        [9500, 9400, 9300, 9200, 9100, 9000, 8500, 8400, 8300, 8200, 8100],
        trackingScenarioId,
        'Smooth Tracking'
      )
    )

    const findings = detectCategoryWeaknesses(summaries, {
      referenceDate: '2026-06-15',
      neglectedAfterDays: 14,
      lowVolumeSessionThreshold: 20,
    })

    const tracking = findings.find((finding) => finding.category === 'tracking')
    expect(tracking?.types).toContain('multi_factor')
    expect(tracking?.types).toContain('declining')
    expect(tracking?.types).toContain('neglected')
    expect(tracking?.types).toContain('low_volume')
    expect(tracking?.score).toBeGreaterThanOrEqual(
      WEAKNESS_SCORE_WEIGHTS.declining +
        WEAKNESS_SCORE_WEIGHTS.neglected +
        WEAKNESS_SCORE_WEIGHTS.low_volume
    )
  })

  it('ranks higher-score weaknesses first with priority labels', () => {
    const decliningSessions = buildScoreSessions(
      'track',
      [9500, 9400, 9300, 9200, 9100, 9000, 8500, 8400, 8300, 8200, 8100],
      trackingScenarioId,
      'Smooth Tracking'
    )
    const neglectedSessions = [
      session('click-1', '2026-04-01', 100, clickingScenarioId, 'Tile Frenzy Mini'),
    ]

    const findings = detectCategoryWeaknesses(
      computeCategoryTrendSummaries([...decliningSessions, ...neglectedSessions]),
      {
        referenceDate: '2026-05-15',
        neglectedAfterDays: 14,
      }
    )

    expect(findings.length).toBeGreaterThanOrEqual(2)
    expect(findings[0]?.priority).toBe(1)
    expect(findings[1]?.priority).toBe(2)
    expect(findings[0]!.score).toBeGreaterThanOrEqual(findings[1]!.score)
  })

  it('assigns severity from score thresholds', () => {
    const decliningOnly = detectCategoryWeaknesses(
      computeCategoryTrendSummaries(
        buildScoreSessions(
          'track',
          [9500, 9400, 9300, 9200, 9100, 9000, 8500, 8400, 8300, 8200, 8100],
          trackingScenarioId,
          'Smooth Tracking'
        )
      ),
      { referenceDate: '2026-05-15' }
    )

    expect(decliningOnly[0]?.score).toBe(WEAKNESS_SCORE_WEIGHTS.declining)
    expect(decliningOnly[0]?.severity).toBe('medium')

    const multiFactor = detectCategoryWeaknesses(
      computeCategoryTrendSummaries(
        buildScoreSessions(
          'track',
          [9500, 9400, 9300, 9200, 9100, 9000, 8500, 8400, 8300, 8200, 8100],
          trackingScenarioId,
          'Smooth Tracking'
        )
      ),
      {
        referenceDate: '2026-06-15',
        neglectedAfterDays: 14,
        lowVolumeSessionThreshold: 20,
      }
    )

    expect(multiFactor[0]?.severity).toBe('high')
  })

  it('does not flag improving categories as weaknesses', () => {
    const summaries = computeCategoryTrendSummaries(
      buildScoreSessions(
        'track',
        [8000, 8100, 8200, 8300, 8400, 9000, 9100, 9200, 9300, 9400, 9500],
        trackingScenarioId,
        'Smooth Tracking'
      )
    )

    const findings = detectCategoryWeaknesses(summaries, {
      referenceDate: '2026-05-15',
    })

    expect(findings.find((finding) => finding.category === 'tracking')).toBeUndefined()
  })

  it('returns no findings below the minimum score threshold', () => {
    const summaries = computeCategoryTrendSummaries([
      session('track-1', '2026-05-14', 900, trackingScenarioId, 'Smooth Tracking'),
      session('track-2', '2026-05-15', 910, trackingScenarioId, 'Smooth Tracking'),
    ])

    const findings = detectCategoryWeaknesses(summaries, {
      referenceDate: '2026-05-15',
      minimumScore: WEAKNESS_MINIMUM_SCORE + 100,
    })

    expect(findings).toHaveLength(0)
  })
})

describe('weakness coaching readiness', () => {
  it('returns top weaknesses and recommendation seeds without scenarios', () => {
    const summaries = computeCategoryTrendSummaries(
      buildScoreSessions(
        'track',
        [9500, 9400, 9300, 9200, 9100, 9000, 8500, 8400, 8300, 8200, 8100],
        trackingScenarioId,
        'Smooth Tracking'
      )
    )
    const findings = detectCategoryWeaknesses(summaries, {
      referenceDate: '2026-05-15',
    })
    const top = getTopWeaknesses(findings, 1)

    expect(top).toHaveLength(1)
    expect(buildWeaknessRecommendationSeed(top[0]!).category).toBe('tracking')
    expect(buildWeaknessRecommendationSeed(top[0]!).trendDirection).toBe('declining')
  })
})
