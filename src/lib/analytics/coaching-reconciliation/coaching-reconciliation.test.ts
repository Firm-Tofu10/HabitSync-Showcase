import { describe, expect, it } from 'vitest'

import type { PracticeBlock } from '../session-context'
import type { CategoryTrendSummary, LogDisplayRecord } from '../types'
import type { WeaknessFinding } from '../weakness-findings'
import type { WeaknessLifecycleRecord } from '../weakness-lifecycle'
import type { CoachingInsight } from '../coaching-insights'
import type { PracticeRecommendation } from '../practice-recommendations'
import type { EvaluationDashboard } from '../evaluation-framework'

function emptyEvaluation(): EvaluationDashboard {
  return {
    version: 2,
    generatedAt: '2026-06-11',
    results: [],
    recommendationOutcomes: [],
    weaknessResolutions: [],
    insightOutcomes: [],
    insightAccuracySnapshots: [],
    coachingEffectiveness: {
      score: 50,
      followThroughRate: 0,
      weaknessResolutionRate: 0,
      averageImprovementPercent: 0,
      formula: 'test',
    },
    recommendationsFollowed: 0,
    recommendationsTotal: 0,
    partialRecommendationsFollowed: 0,
    weaknessesResolved: 0,
    weaknessesTotal: 0,
    averageImprovementPercent: 0,
    weaknessLifecycleRecords: [],
    categoryImprovementCredits: [],
  }
}
import {
  applyCoachingReconciliation,
  buildCategorySessionEvidence,
  buildCoachingReconciliationContext,
  buildRecoveryCredits,
  isPositivePracticeBlock,
  reconcileCoachingInsights,
  reconcilePracticeRecommendations,
} from './index'
import { generateReconciledDailyCoachingSummary } from './reconcile-daily-summary'
import { buildReconciledCategoryStates } from './reconcile-lifecycle'

function block(
  id: string,
  category: PracticeBlock['category'],
  scenarioName: string,
  date: string,
  warmupPct: number,
  peakPos: number,
  firstForm: number,
  peakForm: number
): PracticeBlock {
  return {
    blockId: id,
    scenarioId: 'scenario-1',
    scenarioName,
    category,
    startTime: `${date}T22:00:00.000Z`,
    endTime: `${date}T22:15:00.000Z`,
    sessionCount: 3,
    sessions: [],
    metricId: 'score',
    metricName: 'Score',
    metricUnit: 'points',
    metricDirection: 'higher_better',
    warmupProfile: {
      warmupSessionCount: 1,
      warmupDurationMinutes: 5,
      warmupPercentage: warmupPct,
    },
    peakProfile: {
      bestSession: null,
      bestMetricValues: {},
      peakPositionInBlock: peakPos,
    },
    fatigueProfile: {
      fatigueDetected: false,
      postPeakDeclinePercent: null,
      sessionsAfterPeak: 0,
    },
    consistencyProfile: {
      variance: null,
      standardDeviation: null,
      scoreSpread: null,
    },
    formProfile: {
      blockPeakForm: peakForm,
      blockAverageForm: (firstForm + peakForm) / 2,
      firstAttemptForm: firstForm,
    },
  }
}

function log(date: string, scenarioName: string): LogDisplayRecord {
  return {
    logId: `log-${date}-${scenarioName}`,
    date,
    sessionTimestamp: `${date}T22:00:00.000Z`,
    scenarioId: 'scenario-1',
    scenarioName,
    source: 'kovaaks',
    isImported: true,
    score: 100,
    accuracy: 90,
    kills: 10,
    misses: 1,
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
  lastPlayed: '2026-06-11',
  daysSinceLastPlayed: 0,
  sessionCount: 10,
  scenarioCount: 2,
  recommendationContext: {
    primaryTrendDirection: 'declining',
    scoreTrendDirection: 'declining',
  },
}

const improvingTrend: CategoryTrendSummary = {
  category: 'switching',
  metricId: 'score',
  metricName: 'Score',
  unit: 'points',
  direction: 'higher_better',
  latestValue: 13000,
  lastFiveAverage: 13000,
  previousFiveAverage: 12000,
  absoluteChange: 1000,
  percentChange: 8,
  trendDirection: 'improving',
  sessionSampleCount: 10,
  lastSessionDate: '2026-06-11',
  scenarioCount: 2,
}

describe('coaching reconciliation', () => {
  it('marks positive practice blocks and awards recovery credit', () => {
    const practiceBlock = block(
      'b1',
      'switching',
      'Target Switching 360',
      '2026-06-11',
      33,
      2,
      13000,
      13668
    )

    expect(isPositivePracticeBlock(practiceBlock)).toBe(true)

    const evidence = buildCategorySessionEvidence({
      practiceBlocks: [practiceBlock],
      logs: [log('2026-06-11', 'Target Switching 360')],
      referenceDate: '2026-06-11',
    })

    const switchingEvidence = evidence.find((item) => item.category === 'switching')
    expect(switchingEvidence?.positiveBlockCount).toBe(1)
    expect(switchingEvidence?.strongestOutcome).not.toBe('none')

    const credits = buildRecoveryCredits({
      currentForm: [
        {
          category: 'switching',
          scopeName: 'Switching',
          metricName: 'Score',
          percentOfRecentPeak: 59,
          formStatus: 'RECOVERING',
          trendDirection: 'improving',
        },
      ],
      sessionEvidence: evidence,
      coachingTrendSummaries: [improvingTrend],
      stabilizedMetadata: [
        {
          category: 'switching',
          rawTrendDirection: 'declining',
          coachingTrendDirection: 'improving',
          confidence: 'medium',
          recentlyPracticed: true,
          suppressDecliningWeakness: true,
          rationale: 'Recovery after practice',
          rawPercentChange: -20,
          coachingPercentChange: 8,
        },
      ],
      activeWeaknesses: [switchingWeakness],
    })

    const switchingCredit = credits.find((item) => item.category === 'switching')
    expect(switchingCredit?.creditScore).toBeGreaterThanOrEqual(45)
    expect(switchingCredit?.suggestedState).toBe('improving')
  })

  it('upgrades active weakness to improving when form and session evidence conflict', () => {
    const baseLifecycle: WeaknessLifecycleRecord[] = [
      {
        category: 'switching',
        state: 'active',
        stateSince: '2026-06-11',
        resolvedAt: null,
        evidence: ['Declining trend'],
        activeWeaknessScore: 50,
      },
    ]

    const context = buildCoachingReconciliationContext({
      weaknessFindings: [switchingWeakness],
      baseLifecycle,
      currentForm: [
        {
          category: 'switching',
          scopeName: 'Switching',
          metricName: 'Score',
          percentOfRecentPeak: 59,
          formStatus: 'RECOVERING',
          trendDirection: 'improving',
        },
      ],
      practiceBlocks: [
        block('b1', 'switching', 'Target Switching 360', '2026-06-11', 33, 2, 13000, 13668),
      ],
      coachingTrendSummaries: [improvingTrend],
      stabilizedMetadata: [
        {
          category: 'switching',
          rawTrendDirection: 'declining',
          coachingTrendDirection: 'improving',
          confidence: 'medium',
          recentlyPracticed: true,
          suppressDecliningWeakness: true,
          rationale: 'Recovery after practice',
          rawPercentChange: -20,
          coachingPercentChange: 8,
        },
      ],
      logs: [log('2026-06-11', 'Target Switching 360')],
      referenceDate: '2026-06-11',
    })

    expect(
      context.lifecycle.find((record) => record.category === 'switching')?.state
    ).toBe('improving')

    const states = context.categoryStates
    const switchingState = states.find((state) => state.category === 'switching')
    expect(switchingState?.coachingAlignment).toBe('recovering')
  })

  it('reduces declining insight severity when session evidence supports recovery', () => {
    const states = buildReconciledCategoryStates({
      currentForm: [
        {
          category: 'switching',
          scopeName: 'Switching',
          metricName: 'Score',
          percentOfRecentPeak: 59,
          formStatus: 'RECOVERING',
          trendDirection: 'improving',
        },
      ],
      sessionEvidence: buildCategorySessionEvidence({
        practiceBlocks: [
          block('b1', 'switching', 'Target Switching 360', '2026-06-11', 33, 2, 13000, 13668),
        ],
        logs: [log('2026-06-11', 'Target Switching 360')],
        referenceDate: '2026-06-11',
      }),
      recoveryCredits: buildRecoveryCredits({
        currentForm: [
          {
            category: 'switching',
            scopeName: 'Switching',
            metricName: 'Score',
            percentOfRecentPeak: 59,
            formStatus: 'RECOVERING',
            trendDirection: 'improving',
          },
        ],
        sessionEvidence: buildCategorySessionEvidence({
          practiceBlocks: [
            block('b1', 'switching', 'Target Switching 360', '2026-06-11', 33, 2, 13000, 13668),
          ],
          logs: [log('2026-06-11', 'Target Switching 360')],
          referenceDate: '2026-06-11',
        }),
        coachingTrendSummaries: [improvingTrend],
        stabilizedMetadata: [],
        activeWeaknesses: [switchingWeakness],
      }),
      lifecycle: [
        {
          category: 'switching',
          state: 'improving',
          stateSince: '2026-06-11',
          resolvedAt: null,
          evidence: [],
          activeWeaknessScore: 50,
        },
      ],
      activeWeaknesses: [switchingWeakness],
    })

    const baseInsights: CoachingInsight[] = [
      {
        insightId: 'insight:switching:declining',
        insightType: 'DECLINING_SKILL',
        category: 'switching',
        priority: 'high',
        severity: 'medium',
        title: 'Declining Skill',
        summary: 'Switching trend is declining.',
        evidence: [],
        recommendationIds: [],
        weaknessIds: [],
        formStatus: 'RECOVERING',
        trendDirection: 'improving',
        score: 70,
        generatedAt: '2026-06-11',
      },
    ]

    const reconciled = reconcileCoachingInsights({
      baseInsights,
      categoryStates: states,
      referenceDate: '2026-06-11',
    })

    const declining = reconciled.find(
      (insight) => insight.insightType === 'DECLINING_SKILL'
    )
    expect(declining?.priority).not.toBe('high')
    expect(
      reconciled.some((insight) => insight.insightType === 'RECOVERING_SKILL')
    ).toBe(true)
  })

  it('aligns recommendations and daily summary around consolidation', () => {
    const states = buildReconciledCategoryStates({
      currentForm: [
        {
          category: 'switching',
          scopeName: 'Switching',
          metricName: 'Score',
          percentOfRecentPeak: 59,
          formStatus: 'RECOVERING',
          trendDirection: 'improving',
        },
      ],
      sessionEvidence: buildCategorySessionEvidence({
        practiceBlocks: [
          block('b1', 'switching', 'Target Switching 360', '2026-06-11', 33, 2, 13000, 13668),
        ],
        logs: [log('2026-06-11', 'Target Switching 360')],
        referenceDate: '2026-06-11',
      }),
      recoveryCredits: buildRecoveryCredits({
        currentForm: [
          {
            category: 'switching',
            scopeName: 'Switching',
            metricName: 'Score',
            percentOfRecentPeak: 59,
            formStatus: 'RECOVERING',
            trendDirection: 'improving',
          },
        ],
        sessionEvidence: buildCategorySessionEvidence({
          practiceBlocks: [
            block('b1', 'switching', 'Target Switching 360', '2026-06-11', 33, 2, 13000, 13668),
          ],
          logs: [log('2026-06-11', 'Target Switching 360')],
          referenceDate: '2026-06-11',
        }),
        coachingTrendSummaries: [improvingTrend],
        stabilizedMetadata: [],
        activeWeaknesses: [switchingWeakness],
      }),
      lifecycle: [
        {
          category: 'switching',
          state: 'improving',
          stateSince: '2026-06-11',
          resolvedAt: null,
          evidence: [],
          activeWeaknessScore: 50,
        },
      ],
      activeWeaknesses: [switchingWeakness],
    })

    const baseRecommendations: PracticeRecommendation[] = [
      {
        category: 'switching',
        priority: 1,
        recommendationScore: 55,
        recommendationType: 'recover',
        reason: 'Switching category trend is declining.',
        reasons: ['Declining trend'],
        suggestedScenarios: ['Target Switching 360 Thin'],
        supportingEvidence: [],
        weaknessScore: 50,
        severity: 'medium',
      },
    ]

    const recommendations = reconcilePracticeRecommendations({
      baseRecommendations,
      categoryStates: states,
      logs: [log('2026-06-11', 'Target Switching 360')],
      referenceDate: '2026-06-11',
    })

    expect(
      recommendations.some(
        (recommendation) =>
          recommendation.category === 'switching' &&
          recommendation.reason.toLowerCase().includes('consolidate')
      )
    ).toBe(true)
    expect(
      recommendations.some(
        (recommendation) =>
          recommendation.category === 'switching' &&
          recommendation.recommendationType === 'recover'
      )
    ).toBe(false)

    const evaluation = emptyEvaluation()

    const dailySummary = generateReconciledDailyCoachingSummary({
      referenceDate: '2026-06-11',
      categoryStates: states,
      recommendations,
      insights: [
        {
          insightId: 'insight:switching:declining',
          insightType: 'DECLINING_SKILL',
          category: 'switching',
          priority: 'low',
          severity: 'medium',
          title: 'Declining Skill',
          summary: 'Switching trend is declining.',
          evidence: [],
          recommendationIds: [],
          weaknessIds: [],
          formStatus: 'RECOVERING',
          trendDirection: 'improving',
          score: 30,
          generatedAt: '2026-06-11',
        },
      ],
      evaluation,
      stabilizedMetadata: [],
      weaknessLifecycle: [],
      currentForm: [],
      sessionContext: [],
      graceStatuses: [],
      coachNarratives: [],
      categoryPerformanceRecords: [],
    })

    const winCategories = dailySummary.todaysWins
      .join(' ')
      .toLowerCase()
    const concernCategories = dailySummary.todaysConcerns
      .join(' ')
      .toLowerCase()

    expect(winCategories).toContain('switching')
    expect(concernCategories.includes('switching')).toBe(false)
  })

  it('applyCoachingReconciliation returns aligned coaching bundle', () => {
    const context = buildCoachingReconciliationContext({
      weaknessFindings: [switchingWeakness],
      baseLifecycle: [
        {
          category: 'switching',
          state: 'active',
          stateSince: '2026-06-11',
          resolvedAt: null,
          evidence: ['Declining trend'],
          activeWeaknessScore: 50,
        },
      ],
      currentForm: [
        {
          category: 'switching',
          scopeName: 'Switching',
          metricName: 'Score',
          percentOfRecentPeak: 59,
          formStatus: 'RECOVERING',
          trendDirection: 'improving',
        },
      ],
      practiceBlocks: [
        block('b1', 'switching', 'Target Switching 360', '2026-06-11', 33, 2, 13000, 13668),
      ],
      coachingTrendSummaries: [improvingTrend],
      stabilizedMetadata: [
        {
          category: 'switching',
          rawTrendDirection: 'declining',
          coachingTrendDirection: 'improving',
          confidence: 'medium',
          recentlyPracticed: true,
          suppressDecliningWeakness: true,
          rationale: 'Recovery after practice',
          rawPercentChange: -20,
          coachingPercentChange: 8,
        },
      ],
      logs: [log('2026-06-11', 'Target Switching 360')],
      referenceDate: '2026-06-11',
    })

    const output = applyCoachingReconciliation({
      weaknessFindings: [switchingWeakness],
      baseLifecycle: [],
      currentForm: [],
      practiceBlocks: [],
      coachingTrendSummaries: [],
      stabilizedMetadata: [],
      logs: [log('2026-06-11', 'Target Switching 360')],
      baseRecommendations: [
        {
          category: 'switching',
          priority: 1,
          recommendationScore: 55,
          recommendationType: 'recover',
          reason: 'Switching category trend is declining.',
          reasons: ['Declining trend'],
          suggestedScenarios: ['Target Switching 360 Thin'],
          supportingEvidence: [],
          weaknessScore: 50,
          severity: 'medium',
        },
      ],
      baseInsights: [
        {
          insightId: 'insight:switching:declining',
          insightType: 'DECLINING_SKILL',
          category: 'switching',
          priority: 'high',
          severity: 'medium',
          title: 'Declining Skill',
          summary: 'Switching trend is declining.',
          evidence: [],
          recommendationIds: [],
          weaknessIds: [],
          formStatus: 'RECOVERING',
          trendDirection: 'improving',
          score: 70,
          generatedAt: '2026-06-11',
        },
      ],
      evaluationDashboard: emptyEvaluation(),
      sessionContext: [],
      graceStatuses: [],
      categoryPerformanceRecords: [],
      context,
      referenceDate: '2026-06-11',
    })

    expect(output.lifecycle[0]?.state).toBe('improving')
    expect(output.narratives.length).toBeGreaterThan(0)
    expect(output.dailySummary.todaysWins.length).toBeGreaterThan(0)
  })
})
