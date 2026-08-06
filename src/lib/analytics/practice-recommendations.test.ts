import { describe, expect, it } from 'vitest'

import {
  buildCategoryActivitySummaries,
  computeCategoryTrendSummaries,
} from './category-trends'
import {
  detectCategoryWeaknesses,
} from './weakness-findings'
import {
  buildCoachingMessageSeed,
  buildScenarioPracticeCandidates,
  generatePracticeRecommendations,
  getCuratedScenariosForCategory,
  resolveRecommendationType,
  selectScenariosForCategory,
} from './practice-recommendations'
import type { LogDisplayRecord, SessionRecord } from './types'
import { buildLogDisplayRecord, buildSessionRecord } from './test-fixtures'

const scoreId = '22222222-2222-4222-8222-222222222222'
const trackingScenarioId = 'scenario-tracking'
const trackingScenarioBId = 'scenario-tracking-b'
const trackingScenarioCId = 'scenario-tracking-c'
const clickingScenarioId = 'scenario-clicking'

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

function logRow(
  logId: string,
  date: string,
  scenarioId: string,
  scenarioName: string
): LogDisplayRecord {
  return buildLogDisplayRecord({
    logId,
    date,
    sessionTimestamp: null,
    scenarioId,
    scenarioName,
    isImported: true,
    score: 100,
    accuracy: 90,
    kills: 10,
    misses: 1,
  })
}

describe('selectScenariosForCategory', () => {
  it('returns tracking scenarios for a tracking weakness', () => {
    const candidates = buildScenarioPracticeCandidates(
      [
        logRow('l1', '2026-05-01', trackingScenarioId, 'Smooth Tracking'),
        logRow('l2', '2026-05-02', trackingScenarioId, 'Smooth Tracking'),
        logRow('l3', '2026-05-03', trackingScenarioId, 'Smooth Tracking'),
        logRow('l4', '2026-05-10', trackingScenarioBId, 'Air Dodge'),
        logRow('l5', '2026-05-11', trackingScenarioCId, 'Thin Aiming Long'),
        logRow('l6', '2026-05-12', clickingScenarioId, 'Tile Frenzy Mini'),
      ],
      '2026-05-15'
    )

    const selected = selectScenariosForCategory('tracking', candidates, 3)

    expect(selected).toContain('Smooth Tracking')
    expect(selected).toContain('Air Dodge')
    expect(selected).toContain('Thin Aiming Long')
    expect(selected).not.toContain('Tile Frenzy Mini')
  })

  it('prefers neglected scenarios with sufficient historical data', () => {
    const candidates = buildScenarioPracticeCandidates(
      [
        logRow('recent-1', '2026-05-14', trackingScenarioBId, 'Air Dodge'),
        ...Array.from({ length: 4 }, (_, index) =>
          logRow(
            `old-${index}`,
            '2026-04-01',
            trackingScenarioId,
            'Smooth Tracking'
          )
        ),
      ],
      '2026-05-15'
    )

    const selected = selectScenariosForCategory('tracking', candidates, 2)

    expect(selected[0]).toBe('Smooth Tracking')
  })
})

describe('generatePracticeRecommendations', () => {
  it('creates recover recommendations for declining categories', () => {
    const categoryTrendSummaries = computeCategoryTrendSummaries(
      buildScoreSessions(
        'track',
        [9500, 9400, 9300, 9200, 9100, 9000, 8500, 8400, 8300, 8200, 8100],
        trackingScenarioId,
        'Smooth Tracking'
      )
    )
    const weaknesses = detectCategoryWeaknesses(categoryTrendSummaries, {
      referenceDate: '2026-05-15',
    })
    const logs = [
      logRow('l1', '2026-05-11', trackingScenarioId, 'Smooth Tracking'),
      logRow('l2', '2026-05-10', trackingScenarioBId, 'Air Dodge'),
      logRow('l3', '2026-05-09', trackingScenarioCId, 'Thin Aiming Long'),
    ]

    const recommendations = generatePracticeRecommendations({
      weaknessFindings: weaknesses,
      logs,
      referenceDate: '2026-05-15',
    })

    expect(recommendations).toHaveLength(1)
    expect(recommendations[0]?.category).toBe('tracking')
    expect(recommendations[0]?.recommendationType).toBe('recover')
    expect(recommendations[0]?.reason).toContain('declining')
    expect(recommendations[0]?.suggestedScenarios.length).toBeGreaterThan(0)
    expect(recommendations[0]?.supportingEvidence.length).toBeGreaterThan(0)
  })

  it('creates revisit recommendations for neglected categories', () => {
    const neglectedSessions = Array.from({ length: 11 }, (_, index) =>
      session(
        `click-${index + 1}`,
        `2026-04-${String(index + 1).padStart(2, '0')}`,
        1000 + index,
        clickingScenarioId,
        'Tile Frenzy Mini'
      )
    )
    const categoryTrendSummaries = computeCategoryTrendSummaries(neglectedSessions)
    const weaknesses = detectCategoryWeaknesses(categoryTrendSummaries, {
      referenceDate: '2026-05-15',
      neglectedAfterDays: 14,
    })

    const recommendations = generatePracticeRecommendations({
      weaknessFindings: weaknesses,
      logs: neglectedSessions.map((entry, index) =>
        logRow(
          entry.logId,
          entry.date,
          clickingScenarioId,
          'Tile Frenzy Mini'
        )
      ),
      referenceDate: '2026-05-15',
    })

    expect(recommendations[0]?.recommendationType).toBe('revisit')
    expect(recommendations[0]?.suggestedScenarios).toContain('Tile Frenzy Mini')
  })

  it('creates explore recommendations for low-volume categories', () => {
    const categoryTrendSummaries = computeCategoryTrendSummaries(
      buildScoreSessions(
        'track',
        [900, 910, 920, 930, 940, 950, 960, 970, 980, 990, 1000],
        trackingScenarioId,
        'Smooth Tracking'
      )
    )
    const weaknesses = detectCategoryWeaknesses(categoryTrendSummaries, {
      referenceDate: '2026-05-15',
      lowVolumeSessionThreshold: 20,
    })

    const recommendations = generatePracticeRecommendations({
      weaknessFindings: weaknesses,
      logs: buildScoreSessions(
        'track',
        [900, 910],
        trackingScenarioId,
        'Smooth Tracking'
      ).map((entry) =>
        logRow(entry.logId, entry.date, trackingScenarioId, 'Smooth Tracking')
      ),
      referenceDate: '2026-05-15',
    })

    expect(recommendations[0]?.recommendationType).toBe('explore')
  })

  it('ranks recommendations by recommendation score', () => {
    const decliningSessions = buildScoreSessions(
      'track',
      [9500, 9400, 9300, 9200, 9100, 9000, 8500, 8400, 8300, 8200, 8100],
      trackingScenarioId,
      'Smooth Tracking'
    )
    const neglectedSessions = [
      session('click-1', '2026-04-01', 100, clickingScenarioId, 'Tile Frenzy Mini'),
    ]

    const categoryTrendSummaries = computeCategoryTrendSummaries([
      ...decliningSessions,
      ...neglectedSessions,
    ])
    const weaknesses = detectCategoryWeaknesses(categoryTrendSummaries, {
      referenceDate: '2026-05-15',
      neglectedAfterDays: 14,
    })

    const recommendations = generatePracticeRecommendations({
      weaknessFindings: weaknesses,
      logs: [
        logRow('t1', '2026-05-11', trackingScenarioId, 'Smooth Tracking'),
        logRow('c1', '2026-04-01', clickingScenarioId, 'Tile Frenzy Mini'),
      ],
      referenceDate: '2026-05-15',
    })

    expect(recommendations.length).toBeGreaterThanOrEqual(2)
    expect(recommendations[0]!.recommendationScore).toBeGreaterThanOrEqual(
      recommendations[1]!.recommendationScore
    )
    expect(recommendations[0]?.priority).toBe(1)
    expect(recommendations[1]?.priority).toBe(2)
  })

  it('does not generate recommendations for healthy improving categories', () => {
    const categoryTrendSummaries = computeCategoryTrendSummaries(
      buildScoreSessions(
        'track',
        [8000, 8100, 8200, 8300, 8400, 9000, 9100, 9200, 9300, 9400, 9500],
        trackingScenarioId,
        'Smooth Tracking'
      )
    )
    const weaknesses = detectCategoryWeaknesses(categoryTrendSummaries, {
      referenceDate: '2026-05-15',
    })

    const recommendations = generatePracticeRecommendations({
      weaknessFindings: weaknesses,
      logs: [logRow('l1', '2026-05-11', trackingScenarioId, 'Smooth Tracking')],
      referenceDate: '2026-05-15',
    })

    expect(recommendations).toHaveLength(0)
  })

  it('includes explainability fields and coaching seeds', () => {
    const categoryTrendSummaries = computeCategoryTrendSummaries(
      buildScoreSessions(
        'track',
        [9500, 9400, 9300, 9200, 9100, 9000, 8500, 8400, 8300, 8200, 8100],
        trackingScenarioId,
        'Smooth Tracking'
      )
    )
    const weaknesses = detectCategoryWeaknesses(categoryTrendSummaries, {
      referenceDate: '2026-05-15',
    })

    const recommendations = generatePracticeRecommendations({
      weaknessFindings: weaknesses,
      logs: [logRow('l1', '2026-05-11', trackingScenarioId, 'Smooth Tracking')],
      referenceDate: '2026-05-15',
    })

    const seed = buildCoachingMessageSeed(recommendations[0]!)
    expect(seed.reason).toBeTruthy()
    expect(seed.evidence.length).toBeGreaterThan(0)
    expect(seed.suggestedScenarios.length).toBeGreaterThan(0)
    expect(resolveRecommendationType(weaknesses[0]!)).toBe('recover')
  })
})

describe('getCuratedScenariosForCategory', () => {
  it('includes known clicking scenarios', () => {
    const clicking = getCuratedScenariosForCategory('clicking')
    expect(clicking).toContain('Tile Frenzy Mini')
    expect(clicking).toContain('1wall6targets TE')
  })
})
