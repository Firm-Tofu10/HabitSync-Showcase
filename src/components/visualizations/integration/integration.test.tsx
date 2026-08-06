// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { buildLearningAnalytics } from '@/lib/learning'
import { buildWaterIntakeAnalytics } from '@/lib/water-intake'
import type { CurrentFormOverviewItem, PerformanceRecord } from '@/lib/analytics/current-form'
import type { CategoryTrendSummary, LogDisplayRecord, SessionRecord } from '@/lib/analytics/types'
import { buildLogDisplayRecord, buildSessionRecord } from '@/lib/analytics/test-fixtures'

import { AimAnalyticsVisuals } from './AimAnalyticsVisuals'
import { AimVisualSummary } from './AimVisualSummary'
import { LearningVisualSummary } from './LearningVisualSummary'
import { WaterVisualSummary } from './WaterVisualSummary'

afterEach(cleanup)

const noop = () => {}

const sampleSessions: SessionRecord[] = [
  buildSessionRecord({
    logId: 's1',
    date: '2026-06-01',
    sessionTimestamp: null,
    scenarioId: 'sc',
    scenarioName: 'Drill A',
    source: 'manual',
    metrics: [
      { metricId: 'acc', metricName: 'Accuracy', unit: '%', direction: 'higher_better', value: 88 },
    ],
  }),
  buildSessionRecord({
    logId: 's2',
    date: '2026-06-02',
    sessionTimestamp: null,
    scenarioId: 'sc',
    scenarioName: 'Drill A',
    source: 'manual',
    metrics: [
      { metricId: 'acc', metricName: 'Accuracy', unit: '%', direction: 'higher_better', value: 91 },
    ],
  }),
]

const sampleLogs: LogDisplayRecord[] = [
  buildLogDisplayRecord({
    logId: 's1',
    date: '2026-06-01',
    sessionTimestamp: null,
    scenarioId: 'sc',
    scenarioName: 'Drill A',
    source: 'manual',
    isImported: false,
    score: 100,
    accuracy: 88,
    kills: null,
    misses: null,
  }),
]

const sampleCurrentForm: CurrentFormOverviewItem[] = [
  {
    category: 'tracking',
    scopeName: 'Tracking',
    metricName: 'Accuracy',
    percentOfRecentPeak: 84,
    formStatus: 'RECOVERING',
    trendDirection: 'improving',
  },
]

function perfRecord(scopeId: string, scopeName: string, currentForm: number): PerformanceRecord {
  return {
    scopeType: 'category',
    scopeId,
    scopeName,
    metricId: 'm-acc',
    metricName: 'Accuracy',
    unit: '%',
    direction: 'higher_better',
    careerBest: 100,
    recentBest: 95,
    currentForm,
    trendDirection: 'improving',
    lastUpdated: '2026-06-02',
    gapVsCareerPercent: null,
    gapVsRecentPercent: null,
    formStatus: 'STABLE',
  }
}

const sampleCategoryRecords: PerformanceRecord[] = [
  perfRecord('tracking', 'Tracking', 92),
  perfRecord('clicking', 'Clicking', 60),
  perfRecord('switching', 'Switching', 78),
]

const sampleCategoryTrends: CategoryTrendSummary[] = [
  {
    category: 'tracking',
    metricId: 'm-acc',
    metricName: 'Accuracy',
    unit: '%',
    direction: 'higher_better',
    latestValue: 92,
    lastFiveAverage: 90,
    previousFiveAverage: 85,
    absoluteChange: 5,
    percentChange: 5,
    trendDirection: 'improving',
    sessionSampleCount: 20,
    lastSessionDate: '2026-06-02',
    scenarioCount: 2,
  },
]

describe('AimVisualSummary', () => {
  it('renders the overview visualization models', () => {
    render(
      <AimVisualSummary
        loading={false}
        sessions={sampleSessions}
        currentForm={sampleCurrentForm}
        categoryRecords={sampleCategoryRecords}
        categoryTrendSummaries={sampleCategoryTrends}
        recommendations={[]}
        readiness={null}
        logs={sampleLogs}
        dailySummary={null}
        intent="IMPROVE"
        supportedIntents={['MAINTAIN', 'IMPROVE', 'INTENSIVE']}
        onIntentChange={noop}
        referenceDate="2026-06-02"
      />
    )

    expect(screen.getAllByText('Current State').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Why').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Performance').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Long-Term Development').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Coaching').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Skill Profile').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Performance Timeline').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Current Form by Category').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Weakness Snapshot').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Readiness').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Recent Progress').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Daily Summary').length).toBeGreaterThan(0)
  })

  it('renders fallback states with empty data without throwing', () => {
    render(
      <AimVisualSummary
        loading={false}
        sessions={[]}
        currentForm={[]}
        categoryRecords={[]}
        categoryTrendSummaries={[]}
        recommendations={[]}
        readiness={null}
        logs={[]}
        dailySummary={null}
        intent="IMPROVE"
        supportedIntents={['MAINTAIN', 'IMPROVE']}
        onIntentChange={noop}
      />
    )

    // Cards still render their titles even when the underlying model is empty.
    expect(screen.getAllByText('Skill Profile').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Performance Timeline').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Weakness Snapshot').length).toBeGreaterThan(0)
  })

  it('shows the loading skeletons when loading', () => {
    const { container } = render(
      <AimVisualSummary
        loading
        sessions={[]}
        currentForm={[]}
        categoryRecords={[]}
        categoryTrendSummaries={[]}
        recommendations={[]}
        readiness={null}
        logs={[]}
        dailySummary={null}
        intent="IMPROVE"
        supportedIntents={['MAINTAIN', 'IMPROVE']}
        onIntentChange={noop}
      />
    )
    expect(container).toBeTruthy()
    expect(screen.getAllByText('Performance Timeline').length).toBeGreaterThan(0)
  })
})

describe('AimAnalyticsVisuals', () => {
  it('renders the analytics visualization models', () => {
    render(
      <AimAnalyticsVisuals
        loading={false}
        sessions={sampleSessions}
        categoryTrendSummaries={sampleCategoryTrends}
        categoryPerformanceRecords={sampleCategoryRecords}
        logs={sampleLogs}
        referenceDate="2026-06-02"
      />
    )

    expect(screen.getAllByText('Skill Profile').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Performance Timeline').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Accuracy Trend').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Reaction Time Trend').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Training Distribution').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Consistency Calendar').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Performance Snapshot').length).toBeGreaterThan(0)
  })

  it('renders with fully empty analytics (fallback)', () => {
    render(
      <AimAnalyticsVisuals
        loading={false}
        sessions={[]}
        categoryTrendSummaries={[]}
        categoryPerformanceRecords={[]}
        logs={[]}
      />
    )
    expect(screen.getAllByText('Performance Timeline').length).toBeGreaterThan(0)
  })
})

describe('Lifestyle visual summaries', () => {
  it('renders learning provider models', () => {
    const analytics = buildLearningAnalytics({
      sessions: [],
      weeklyStudyGoalMinutes: 300,
      referenceDate: '2026-06-02',
      trainingIntent: 'MAINTAIN',
    })

    render(
      <LearningVisualSummary
        loading={false}
        analytics={analytics}
        sessions={[]}
        referenceDate="2026-06-02"
        intent="MAINTAIN"
        supportedIntents={['MAINTAIN', 'IMPROVE']}
        onIntentChange={noop}
      />
    )

    expect(screen.getAllByText('Study Snapshot').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Recent Progress').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Performance').length).toBeGreaterThan(0)
  })

  it('renders water provider models', () => {
    const analytics = buildWaterIntakeAnalytics({
      entries: [],
      dailyGoalOz: 100,
      referenceDate: '2026-06-02',
      trainingIntent: 'MAINTAIN',
    })

    render(
      <WaterVisualSummary
        loading={false}
        analytics={analytics}
        entries={[]}
        referenceDate="2026-06-02"
        intent="MAINTAIN"
        supportedIntents={['MAINTAIN', 'IMPROVE']}
        onIntentChange={noop}
      />
    )

    expect(screen.getAllByText('Hydration Snapshot').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Recent Progress').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Performance').length).toBeGreaterThan(0)
  })
})
