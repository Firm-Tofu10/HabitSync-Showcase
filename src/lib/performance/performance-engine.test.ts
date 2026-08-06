import { describe, expect, it } from 'vitest'

import { computeCategoryTrendSummaries } from '@/lib/analytics/category-trends'
import { buildSessionRecord } from '@/lib/analytics/test-fixtures'
import { computeTrendSummaries } from '@/lib/analytics/trends'
import type { SessionRecord } from '@/lib/analytics/types'

import {
  evaluateAimTrainingPerformance,
  evaluateLearningPerformance,
  evaluateWaterIntakePerformance,
  classifyFormStatus,
  PERFORMANCE_ENGINE_VERSION,
} from './index'

const scoreId = '22222222-2222-4222-8222-222222222222'
const clickingScenarioId = 'scenario-clicking-a'

function scoreSession(
  logId: string,
  date: string,
  value: number
): SessionRecord {
  return buildSessionRecord({
    logId,
    date,
    sessionTimestamp: null,
    scenarioId: clickingScenarioId,
    scenarioName: 'Tile Frenzy Mini',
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
  startDate: string
): SessionRecord[] {
  return values.map((value, index) => {
    const date = new Date(`${startDate}T00:00:00`)
    date.setDate(date.getDate() + index)
    return scoreSession(
      `${prefix}-${index + 1}`,
      date.toISOString().slice(0, 10),
      value
    )
  })
}

describe('evaluateAimTrainingPerformance', () => {
  it('returns performance-v1 contract with deterministic form status', () => {
    const sessions = buildScoreSessions(
      'improving',
      [70_000, 75_000, 80_000, 85_000, 90_000],
      '2026-05-20'
    )
    const trendSummaries = computeTrendSummaries(sessions)
    const categoryTrendSummaries = computeCategoryTrendSummaries(sessions)

    const result = evaluateAimTrainingPerformance({
      habitId: 'habit-1',
      sessions,
      trendSummaries,
      categoryTrendSummaries,
      referenceDate: '2026-05-24',
    })

    expect(result.engineVersion).toBe(PERFORMANCE_ENGINE_VERSION)
    expect(result.archetypeId).toBe('aim_training')
    expect(result.categoryRecords.length).toBeGreaterThan(0)
    expect(result.dominantFormStatus).toBeTruthy()
    expect(result.confidence).toBeGreaterThan(0)
    expect(result.categorySnapshots.length).toBeGreaterThan(0)
  })

  it('classifies improving form as recovering or above baseline', () => {
    const sessions = buildScoreSessions(
      'recover',
      [70_000, 72_000, 74_000, 76_000, 78_000, 80_000, 82_000, 84_000, 86_000, 88_000],
      '2026-05-01'
    )
    const result = evaluateAimTrainingPerformance({
      habitId: 'habit-1',
      sessions,
      trendSummaries: computeTrendSummaries(sessions),
      categoryTrendSummaries: computeCategoryTrendSummaries(sessions),
      referenceDate: '2026-05-30',
    })

    expect(result.categoryRecords[0]?.trendDirection).toBe('improving')
    expect(['RECOVERING', 'ABOVE_BASELINE', 'NEAR_PEAK', 'STABLE']).toContain(
      result.dominantFormStatus
    )
  })

  it('classifies declining form as below baseline', () => {
    const sessions = buildScoreSessions(
      'decline',
      [95_000, 90_000, 85_000, 80_000, 75_000],
      '2026-05-20'
    )
    const result = evaluateAimTrainingPerformance({
      habitId: 'habit-1',
      sessions,
      trendSummaries: computeTrendSummaries(sessions),
      categoryTrendSummaries: computeCategoryTrendSummaries(sessions),
      referenceDate: '2026-05-24',
    })

    expect(result.dominantFormStatus).toBe('BELOW_BASELINE')
  })

  it('handles sparse sessions with low confidence', () => {
    const sessions = buildScoreSessions('sparse', [80_000], '2026-05-20')
    const result = evaluateAimTrainingPerformance({
      habitId: 'habit-1',
      sessions,
      trendSummaries: computeTrendSummaries(sessions),
      categoryTrendSummaries: computeCategoryTrendSummaries(sessions),
      referenceDate: '2026-05-20',
    })

    expect(result.confidence).toBeLessThanOrEqual(40)
  })

  it('detects near peak when within threshold of recent best', () => {
    const sessions = buildScoreSessions(
      'pb',
      [90_000, 92_000, 94_000, 95_000, 96_000],
      '2026-05-01'
    )
    const result = evaluateAimTrainingPerformance({
      habitId: 'habit-1',
      sessions,
      trendSummaries: computeTrendSummaries(sessions),
      categoryTrendSummaries: computeCategoryTrendSummaries(sessions),
      referenceDate: '2026-05-30',
    })

    expect(result.dominantFormStatus).toBe('NEAR_PEAK')
  })

  it('detects regression from best with declining trend', () => {
    const sessions = [
      ...buildScoreSessions('peak', [100_000], '2026-05-01'),
      ...buildScoreSessions('regress', [70_000, 68_000, 65_000, 62_000, 60_000], '2026-05-20'),
    ]
    const result = evaluateAimTrainingPerformance({
      habitId: 'habit-1',
      sessions,
      trendSummaries: computeTrendSummaries(sessions),
      categoryTrendSummaries: computeCategoryTrendSummaries(sessions),
      referenceDate: '2026-05-24',
    })

    expect(result.dominantFormStatus).toBe('BELOW_BASELINE')
  })

  it('classifies plateau as stable when trend is flat', () => {
    const status = classifyFormStatus({
      currentForm: 90,
      recentBest: 96,
      careerBest: 100,
      trendDirection: 'stable',
      gapVsRecentPercent: -6.25,
      gapVsCareerPercent: -10,
    })
    expect(status).toBe('STABLE')
  })
})

describe('evaluateLearningPerformance', () => {
  it('does not require consistency inputs for dominant status', () => {
    const result = evaluateLearningPerformance({
      habitId: 'habit-learning',
      sessions: [
        {
          logId: '1',
          date: '2026-06-04',
          durationMinutes: 45,
          lessonCompleted: true,
          quizScore: 90,
        },
        {
          logId: '2',
          date: '2026-06-03',
          durationMinutes: 40,
          lessonCompleted: true,
          quizScore: 85,
        },
      ],
      weeklyStudyGoalMinutes: 120,
      referenceDate: '2026-06-04',
    })

    expect(result.engineVersion).toBe(PERFORMANCE_ENGINE_VERSION)
    expect(result.habitRecords.length).toBeGreaterThan(0)
    expect(result.dominantFormStatus).toBeTruthy()
  })
})

describe('evaluateWaterIntakePerformance', () => {
  it('evaluates execution quality from goal completion without streak scoring', () => {
    const result = evaluateWaterIntakePerformance({
      habitId: 'habit-water',
      entries: [
        '2026-06-04',
        '2026-06-03',
        '2026-06-02',
        '2026-06-01',
        '2026-05-31',
        '2026-05-30',
        '2026-05-29',
      ].map((date, index) => ({
        logId: `log-${index}`,
        date,
        performedAt: `${date}T12:00:00.000Z`,
        loggedAt: null,
        amountOz: 70,
      })),
      dailyGoalOz: 64,
      referenceDate: '2026-06-04',
    })

    expect(result.dominantFormStatus).toBe('NEAR_PEAK')
    expect(result.evidence.confidence).toBeGreaterThan(0)
  })
})
