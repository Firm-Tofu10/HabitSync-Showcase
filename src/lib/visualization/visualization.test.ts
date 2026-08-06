import { describe, expect, it } from 'vitest'

import type { CurrentFormOverviewItem, PerformanceRecord } from '@/lib/analytics/current-form'
import type { PracticeRecommendation } from '@/lib/analytics/practice-recommendations'
import type { CategoryTrendSummary, SessionRecord } from '@/lib/analytics/types'
import { buildSessionRecord } from '@/lib/analytics/test-fixtures'
import { buildLearningAnalytics } from '@/lib/learning'
import type { StudySessionEntry } from '@/lib/learning'
import type { ReadinessProfile } from '@/lib/training-intent'
import { buildWaterIntakeAnalytics } from '@/lib/water-intake'
import type { WaterIntakeEntry } from '@/lib/water-intake'
import { emptySkillResult, SKILL_ENGINE_VERSION, type CategorySkillRecord, type SkillResult } from '@/lib/skill'

import {
  VisualizationRegistry,
  aimTrainingVisualizationProvider,
  buildCategoryHealthModel,
  buildConsistencyCalendar,
  buildMultiSeriesDailyTrend,
  buildDistributionSeries,
  buildMetricTimeline,
  listMetricTimelineCategories,
  buildReadinessSnapshot,
  buildSkillProfile,
  buildTrainingDistribution,
  buildWeaknessSnapshot,
  buildWeaknessSnapshotFromPrescription,
  getVisualizationRegistryWithDefaults,
  learningVisualizationProvider,
  mapTrendDirection,
  mapUpFlatDown,
  registerDefaultVisualizationProviders,
  waterIntakeVisualizationProvider,
  type VisualizationModel,
} from './index'

function session(
  date: string,
  value: number,
  metricName = 'Accuracy'
): SessionRecord {
  return buildSessionRecord({
    logId: `log-${date}`,
    date,
    sessionTimestamp: `${date}T12:00:00.000Z`,
    scenarioId: 'sc-1',
    scenarioName: 'Test Scenario',
    source: 'manual',
    metrics: [
      {
        metricId: 'm-acc',
        metricName,
        unit: '%',
        direction: 'higher_better',
        value,
      },
    ],
  })
}

function categoryTrend(
  category: CategoryTrendSummary['category'],
  sessionSampleCount: number
): CategoryTrendSummary {
  return {
    category,
    metricId: 'm-acc',
    metricName: 'Accuracy',
    unit: '%',
    direction: 'higher_better',
    latestValue: 90,
    lastFiveAverage: 88,
    previousFiveAverage: 85,
    absoluteChange: 3,
    percentChange: 3.5,
    trendDirection: 'improving',
    sessionSampleCount,
    lastSessionDate: '2026-06-30',
    scenarioCount: 2,
  }
}

describe('visualization utils', () => {
  it('maps analytics trend direction to UI trend', () => {
    expect(mapTrendDirection('improving')).toBe('up')
    expect(mapTrendDirection('declining')).toBe('down')
    expect(mapTrendDirection('stable')).toBe('flat')
    expect(mapTrendDirection('insufficient_data')).toBe('unknown')
    expect(mapTrendDirection(null)).toBe('unknown')
  })

  it('maps up/flat/down current-form direction', () => {
    expect(mapUpFlatDown('up')).toBe('up')
    expect(mapUpFlatDown('flat')).toBe('flat')
    expect(mapUpFlatDown('down')).toBe('down')
    expect(mapUpFlatDown(undefined)).toBe('unknown')
  })
})

describe('series translators', () => {
  it('builds a metric timeline sorted by date, reusing raw values', () => {
    const series = buildMetricTimeline(
      [session('2026-06-03', 92), session('2026-06-01', 88), session('2026-06-02', 90)],
      {
        id: 'timeline',
        title: 'Performance Timeline',
        question: 'Am I improving?',
        metricName: 'Accuracy',
      }
    )
    expect(series.kind).toBe('trend_series')
    expect(series.empty).toBe(false)
    expect(series.unit).toBe('%')
    const ys = series.lines[0].points.map((point) => point.y)
    expect(ys).toEqual([88, 90, 92])
  })

  it('marks a timeline empty when the metric is absent', () => {
    const series = buildMetricTimeline([session('2026-06-01', 88)], {
      id: 'timeline',
      title: 'Reaction Time',
      question: 'Am I faster?',
      metricName: 'Reaction Time',
    })
    expect(series.empty).toBe(true)
    expect(series.lines[0].points).toHaveLength(0)
  })

  it('filters metric timeline points to one Aim category', () => {
    const tracking = buildSessionRecord({
      logId: 'log-track',
      date: '2026-06-01',
      sessionTimestamp: '2026-06-01T12:00:00.000Z',
      scenarioId: 'sc-track',
      scenarioName: 'Smooth Tracking Voltaic',
      source: 'manual',
      metrics: [
        {
          metricId: 'm-acc',
          metricName: 'Accuracy',
          unit: '%',
          direction: 'higher_better',
          value: 35,
        },
      ],
    })
    const switching = buildSessionRecord({
      logId: 'log-switch',
      date: '2026-06-02',
      sessionTimestamp: '2026-06-02T12:00:00.000Z',
      scenarioId: 'sc-switch',
      scenarioName: 'Pasu Track Switch',
      source: 'manual',
      metrics: [
        {
          metricId: 'm-acc',
          metricName: 'Accuracy',
          unit: '%',
          direction: 'higher_better',
          value: 88,
        },
      ],
    })

    const categories = listMetricTimelineCategories([tracking, switching], {
      metricName: 'Accuracy',
    })
    expect(categories.map((entry) => entry.category).sort()).toEqual(['switching', 'tracking'])

    const trackingSeries = buildMetricTimeline([tracking, switching], {
      id: 'timeline-tracking',
      title: 'Performance Timeline · Tracking',
      question: 'Am I improving in Tracking?',
      metricName: 'Accuracy',
      category: 'tracking',
    })
    expect(trackingSeries.empty).toBe(false)
    expect(trackingSeries.lines[0].points.map((point) => point.y)).toEqual([35])
    expect(trackingSeries.lines[0].categoryId).toBe('tracking')

    const switchingSeries = buildMetricTimeline([tracking, switching], {
      id: 'timeline-switching',
      title: 'Performance Timeline · Switching',
      question: 'Am I improving in Switching?',
      metricName: 'Accuracy',
      category: 'switching',
    })
    expect(switchingSeries.lines[0].points.map((point) => point.y)).toEqual([88])
  })

  it('bins values into a distribution with counts summing to total', () => {
    const dist = buildDistributionSeries([10, 20, 20, 30, 40, 50], {
      id: 'dist',
      title: 'Session Lengths',
      question: 'How long are my sessions?',
      binCount: 3,
    })
    expect(dist.kind).toBe('distribution_series')
    expect(dist.total).toBe(6)
    const summed = dist.bins.reduce((acc, bin) => acc + bin.count, 0)
    expect(summed).toBe(6)
  })

  it('builds a consistency calendar with a full grid and normalized intensity', () => {
    const calendar = buildConsistencyCalendar(
      ['2026-06-29', '2026-06-29', '2026-06-30'],
      {
        id: 'calendar',
        title: 'Consistency Calendar',
        question: 'Am I building the habit?',
        referenceDate: '2026-06-30',
        weeks: 4,
      }
    )
    expect(calendar.kind).toBe('heatmap_series')
    expect(calendar.cells).toHaveLength(4 * 7)
    expect(calendar.yLabels).toHaveLength(7)
    expect(calendar.maxValue).toBe(2)
    const busiest = calendar.cells.find((cell) => cell.label === '2026-06-29')
    expect(busiest?.value).toBe(2)
    expect(busiest?.intensity).toBe(1)
  })

  it('builds a multi-series daily trend with gap-filled zeros', () => {
    const series = buildMultiSeriesDailyTrend(
      [
        {
          id: 'reading',
          label: 'Reading',
          dailyTotals: new Map([
            ['2026-07-07', 1],
            ['2026-07-09', 2],
          ]),
        },
        {
          id: 'podcasts',
          label: 'Podcasts',
          dailyTotals: new Map([['2026-07-07', 1]]),
        },
      ],
      {
        id: 'multi',
        title: 'Shared Activity Timeline',
        question: 'Which days had activity?',
        referenceDate: '2026-07-09',
        weeks: 1,
        unit: 'sessions',
      }
    )
    expect(series.lines).toHaveLength(2)
    expect(series.lines[0].points).toHaveLength(7)
    expect(series.lines[0].points.find((point) => point.x === '2026-07-08')?.y).toBe(0)
    expect(series.lines[0].points.find((point) => point.x === '2026-07-09')?.y).toBe(2)
    expect(series.lines[1].points.find((point) => point.x === '2026-07-07')?.y).toBe(1)
  })
})

describe('coaching translators', () => {
  it('builds category health and hides unknown categories', () => {
    const items: CurrentFormOverviewItem[] = [
      {
        category: 'tracking',
        scopeName: 'Tracking',
        metricName: 'Accuracy',
        percentOfRecentPeak: 82,
        formStatus: 'BELOW_BASELINE',
        trendDirection: 'declining',
      },
      {
        category: 'unknown',
        scopeName: 'Unknown',
        metricName: 'Accuracy',
        percentOfRecentPeak: 50,
        formStatus: 'STABLE',
        trendDirection: 'stable',
      },
    ]
    const model = buildCategoryHealthModel(items, {
      id: 'health',
      title: 'Category Health',
      question: 'Which skills need work?',
    })
    expect(model.entries).toHaveLength(1)
    expect(model.entries[0].categoryId).toBe('tracking')
    expect(model.entries[0].trend).toBe('down')
    expect(model.entries[0].severity).toBe('high')
    expect(model.entries[0].status).toBe('Underperforming')
  })

  it('builds a weakness snapshot from canonical prescription volume', () => {
    const snapshot = buildWeaknessSnapshotFromPrescription(
      {
        prescribedRecommendations: [
          {
            recommendation: {
              category: 'clicking',
              priority: 1,
              recommendationScore: 80,
              recommendationType: 'recover',
              reason: 'Activation before gameplay — familiar low-fatigue scenario.',
              reasons: ['Warm-up'],
              suggestedScenarios: ['Tile Frenzy Mini'],
              supportingEvidence: [{ label: 'Priority', value: '1' }],
              weaknessScore: 40,
              severity: 'medium',
            },
            prescriptions: [
              {
                scenario: 'Tile Frenzy Mini',
                category: 'clicking',
                fatigueCost: 'LOW',
                suggestedRunsMin: 2,
                suggestedRunsMax: 3,
                rationale: 'Warm-up',
              },
            ],
          },
        ],
        sessionSequence: [],
      },
      {
        id: 'weak-rx',
        title: 'Weakness Snapshot',
        question: 'What should I train today?',
      }
    )
    expect(snapshot.items).toHaveLength(1)
    expect(snapshot.items[0]?.suggestedRuns).toMatch(/2/)
    expect(snapshot.items[0]?.fatigueCost).toBe('Low')
    expect(snapshot.items[0]?.headline).toContain('Activation')
  })

  it('builds a weakness snapshot with formatted evidence', () => {
    const recs: PracticeRecommendation[] = [
      {
        category: 'clicking',
        priority: 1,
        recommendationScore: 80,
        recommendationType: 'reinforce',
        reason: 'Clicking accuracy is slipping',
        reasons: ['Clicking accuracy is slipping'],
        suggestedScenarios: ['1w6ts'],
        supportingEvidence: [{ label: 'Accuracy', value: '-4%' }],
        weaknessScore: 70,
        severity: 'high',
      },
    ]
    const snapshot = buildWeaknessSnapshot(recs, {
      id: 'weak',
      title: 'Weakness Snapshot',
      question: 'What should I train today?',
    })
    expect(snapshot.items).toHaveLength(1)
    expect(snapshot.items[0].evidence).toEqual(['Accuracy: -4%'])
    expect(snapshot.items[0].severity).toBe('high')
  })

  it('deduplicates training distribution by category', () => {
    const dist = buildTrainingDistribution(
      [categoryTrend('tracking', 12), categoryTrend('tracking', 8), categoryTrend('clicking', 5)],
      { id: 'td', title: 'Training Distribution', question: 'Where do I spend time?' }
    )
    expect(dist.bars).toHaveLength(2)
    const tracking = dist.bars.find((bar) => bar.categoryId === 'tracking')
    expect(tracking?.value).toBe(12)
  })
})

function mockSkillRecord(input: {
  category: string
  skillRating: number
  weightedSessions: number
  metricName?: string
  direction?: PerformanceRecord['direction']
  currentFormPercent?: number
}): CategorySkillRecord {
  const historical = input.skillRating
  const currentForm = input.currentFormPercent ?? input.skillRating
  return {
    category: input.category,
    metricId: 'm-acc',
    metricName: input.metricName ?? 'Score',
    unit: '%',
    direction: input.direction ?? 'higher_better',
    skillRating: input.skillRating,
    confidence: 80,
    components: { historical, currentForm, confidence: 80 },
    weightedSessions: input.weightedSessions,
    weightedAverage: input.skillRating,
    bestValue: 100,
    historicalPercent: historical,
    currentFormPercent: currentForm,
    sampleCount: Math.ceil(input.weightedSessions),
    trendDirection: 'improving',
  }
}

function mockSkillResult(
  records: CategorySkillRecord[],
  overrides: Partial<SkillResult> = {}
): SkillResult {
  return {
    habitId: 'test-habit',
    archetypeId: 'aim_training',
    referenceDate: '2026-06-01',
    records,
    dominantCategory: records[0]?.category ?? null,
    balance: 'specialized',
    confidence: 40,
    evidence: {
      evaluatedAt: '2026-06-01',
      categoryCount: records.length,
      confidence: 40,
      components: [],
      inputsSummary: {},
    },
    engineVersion: SKILL_ENGINE_VERSION,
    ...overrides,
  }
}

function perfRecord(
  scopeId: string,
  scopeName: string,
  overrides: Partial<PerformanceRecord> = {}
): PerformanceRecord {
  return {
    scopeType: 'category',
    scopeId,
    scopeName,
    metricId: 'm-acc',
    metricName: 'Accuracy',
    unit: '%',
    direction: 'higher_better',
    careerBest: 100,
    recentBest: 90,
    currentForm: 80,
    trendDirection: 'improving',
    lastUpdated: '2026-06-30',
    gapVsCareerPercent: null,
    gapVsRecentPercent: null,
    formStatus: 'STABLE',
    ...overrides,
  }
}

describe('skill profile translator', () => {
  it('builds durable skill from SkillResult and reuses session volume for confidence', () => {
    const model = buildSkillProfile(
      mockSkillResult([
        mockSkillRecord({ category: 'tracking', skillRating: 92, weightedSessions: 20 }),
        mockSkillRecord({ category: 'clicking', skillRating: 60, weightedSessions: 3 }),
        mockSkillRecord({ category: 'switching', skillRating: 78, weightedSessions: 2 }),
      ]),
      {
        id: 'sp',
        title: 'Skill Profile',
        question: 'What am I actually good at?',
      }
    )

    expect(model.kind).toBe('skill_profile')
    expect(model.empty).toBe(false)
    expect(model.entries).toHaveLength(3)

    const tracking = model.entries.find((entry) => entry.categoryId === 'tracking')
    expect(tracking?.score).toBeCloseTo(92)
    expect(tracking?.confidence).toBe('high')

    const clicking = model.entries.find((entry) => entry.categoryId === 'clicking')
    expect(clicking?.confidence).toBe('low')

    const switching = model.entries.find((entry) => entry.categoryId === 'switching')
    expect(switching?.confidence).toBe('low')

    expect(model.balance).toBe('specialized')
    expect(model.confidence).toBe('low')
  })

  it('marks the model empty when there are no displayable categories', () => {
    const model = buildSkillProfile(
      emptySkillResult({
        habitId: 'test-habit',
        archetypeId: 'aim_training',
        referenceDate: '2026-06-01',
      }),
      {
      id: 'sp',
      title: 'Skill Profile',
      question: 'What am I actually good at?',
    })
    expect(model.empty).toBe(true)
    expect(model.entries).toHaveLength(0)
  })

  it('maps lower-is-better skill ratings from the contract', () => {
    const model = buildSkillProfile(
      mockSkillResult([
        mockSkillRecord({
          category: 'tracking',
          skillRating: 80,
          weightedSessions: 10,
          metricName: 'Reaction Time',
          direction: 'lower_better',
        }),
      ]),
      { id: 'sp', title: 'Skill Profile', question: 'What am I actually good at?' }
    )
    expect(model.entries[0].score).toBeCloseTo(80)
  })

  it('omits community benchmark fields when no benchmarks option is passed', () => {
    const model = buildSkillProfile(
      mockSkillResult([mockSkillRecord({ category: 'tracking', skillRating: 90, weightedSessions: 12 })]),
      { id: 'sp', title: 'Skill Profile', question: 'What am I actually good at?' }
    )
    const entry = model.entries[0]
    expect(entry.communityAverage).toBeUndefined()
    expect(entry.estimatedPercentile).toBeUndefined()
    expect(entry.ratingBand).toBeUndefined()
  })

  it('attaches optional community benchmark fields when benchmarks are supplied', () => {
    const model = buildSkillProfile(
      mockSkillResult([mockSkillRecord({ category: 'tracking', skillRating: 90, weightedSessions: 12 })]),
      {
        id: 'sp',
        title: 'Skill Profile',
        question: 'What am I actually good at?',
        archetypeId: 'aim_training',
        benchmarks: { goalProfileId: 'voltaic_diamond' },
      }
    )
    const entry = model.entries[0]
    // tracking score ~90 (percent of career best) vs mock tracking benchmark.
    expect(entry.communityAverage).toBe(50)
    expect(entry.ratingBand).toBe('elite') // 90 >= tracking.elite (90)
    expect(typeof entry.estimatedPercentile).toBe('number')
    expect(entry.goalValue).toBe(80) // Voltaic Diamond (tracking, mock)
  })
})

describe('status translators', () => {
  it('builds a readiness snapshot from a profile', () => {
    const profile: ReadinessProfile = {
      state: 'READY',
      score: 74,
      confidence: 'medium',
      evidence: ['Recent sessions trending up'],
      referenceDate: '2026-06-30',
    }
    const snapshot = buildReadinessSnapshot(profile, {
      id: 'r',
      title: 'Readiness',
      question: 'Am I ready to perform?',
    })
    expect(snapshot.empty).toBe(false)
    expect(snapshot.state).toBe('READY')
    expect(snapshot.confidence).toBe('medium')
    expect(snapshot.gauge).toEqual({ min: 0, max: 100, value: 74 })
  })

  it('returns an empty readiness snapshot when profile is missing', () => {
    const snapshot = buildReadinessSnapshot(null, {
      id: 'r',
      title: 'Readiness',
      question: 'Am I ready to perform?',
    })
    expect(snapshot.empty).toBe(true)
    expect(snapshot.state).toBe('UNKNOWN')
  })
})

describe('registry', () => {
  it('registers, resolves, and builds via a provider', () => {
    const registry = new VisualizationRegistry()
    expect(registry.has('aim_training')).toBe(false)
    registry.register(aimTrainingVisualizationProvider)
    expect(registry.has('aim_training')).toBe(true)
    const bundle = registry.buildFor('aim_training', {
      readiness: null,
      logDates: ['2026-06-30'],
    })
    expect(bundle?.archetypeId).toBe('aim_training')
    expect(bundle?.models.length).toBeGreaterThan(0)
  })

  it('returns null when no provider is registered', () => {
    const registry = new VisualizationRegistry()
    expect(registry.buildFor('running', {})).toBeNull()
  })

  it('registers default providers idempotently', () => {
    const registry = new VisualizationRegistry()
    registerDefaultVisualizationProviders(registry)
    registerDefaultVisualizationProviders(registry)
    expect(registry.registeredArchetypes().sort()).toEqual([
      'aim_training',
      'learning',
      'water_intake',
    ])
  })
})

function everyModelHasAQuestion(models: VisualizationModel[]): boolean {
  return models.every((model) => model.question.trim().length > 0)
}

describe('providers', () => {
  it('aim provider produces the expected model kinds', () => {
    const bundle = aimTrainingVisualizationProvider.build({
      sessions: [session('2026-06-01', 88), session('2026-06-02', 90)],
      timelineMetric: { metricName: 'Accuracy' },
      currentFormOverview: [
        {
          category: 'tracking',
          scopeName: 'Tracking',
          metricName: 'Accuracy',
          percentOfRecentPeak: 82,
          formStatus: 'STABLE',
          trendDirection: 'stable',
        },
      ],
      categoryTrendSummaries: [categoryTrend('tracking', 10)],
      recommendations: [],
      readiness: null,
      logDates: ['2026-06-01', '2026-06-02'],
      referenceDate: '2026-06-02',
    })
    const kinds = bundle.models.map((model) => model.kind)
    expect(kinds).toContain('trend_series')
    expect(kinds).toContain('category_health')
    expect(kinds).toContain('bar_series')
    expect(kinds).toContain('readiness_snapshot')
    expect(kinds).toContain('heatmap_series')
    expect(everyModelHasAQuestion(bundle.models)).toBe(true)
  })

  it('learning provider translates analytics into models', () => {
    const sessions: StudySessionEntry[] = [
      {
        logId: 'l1',
        date: '2026-06-01',
        durationMinutes: 45,
        topic: 'Algorithms',
        topicCategory: 'algorithms',
        lessonCompleted: true,
        projectWork: false,
      },
      {
        logId: 'l2',
        date: '2026-06-02',
        durationMinutes: 30,
        topic: 'Databases',
        topicCategory: 'databases',
        lessonCompleted: false,
        projectWork: true,
      },
    ]
    const analytics = buildLearningAnalytics({
      sessions,
      weeklyStudyGoalMinutes: 300,
      referenceDate: '2026-06-02',
    })
    const bundle = learningVisualizationProvider.build({
      analytics,
      sessions,
      referenceDate: '2026-06-02',
    })
    const kinds = bundle.models.map((model) => model.kind)
    expect(kinds).toContain('performance_snapshot')
    expect(kinds).toContain('trend_series')
    expect(kinds).toContain('distribution_series')
    expect(kinds).toContain('bar_series')
    expect(kinds).toContain('heatmap_series')
    expect(everyModelHasAQuestion(bundle.models)).toBe(true)
  })

  it('water provider translates analytics into models', () => {
    const entries: WaterIntakeEntry[] = [
      { logId: 'w1', date: '2026-06-01', amountOz: 40 },
      { logId: 'w2', date: '2026-06-02', amountOz: 64 },
    ]
    const analytics = buildWaterIntakeAnalytics({
      entries,
      dailyGoalOz: 64,
      referenceDate: '2026-06-02',
    })
    const bundle = waterIntakeVisualizationProvider.build({
      analytics,
      entries,
      referenceDate: '2026-06-02',
    })
    const kinds = bundle.models.map((model) => model.kind)
    expect(kinds).toContain('performance_snapshot')
    expect(kinds).toContain('trend_series')
    expect(kinds).toContain('distribution_series')
    expect(kinds).toContain('heatmap_series')
    expect(everyModelHasAQuestion(bundle.models)).toBe(true)
  })

  it('exposes a shared registry with defaults registered', () => {
    const registry = getVisualizationRegistryWithDefaults()
    expect(registry.has('aim_training')).toBe(true)
    expect(registry.has('learning')).toBe(true)
    expect(registry.has('water_intake')).toBe(true)
  })
})
