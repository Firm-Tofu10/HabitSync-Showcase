'use client'

import { useMemo } from 'react'

import { useCanonicalTemporalContext } from '@/contexts/CanonicalTemporalContext'
import { useDailyContext } from '@/hooks/useDailyContext'
import { useTrainingIntent } from '@/hooks/useTrainingIntent'

import { CategorySummaryCards } from '@/components/analytics/CategorySummaryCards'
import { EvaluationDashboardSummary } from '@/components/analytics/EvaluationDashboardSummary'
import { CategoryCurrentFormView } from '@/components/analytics/CategoryCurrentFormView'
import { CategoryTrendsView } from '@/components/analytics/CategoryTrendsView'
import { PracticeBlockInsightsView } from '@/components/analytics/PracticeBlockInsightsView'
import { ScenarioCurrentFormView } from '@/components/analytics/ScenarioCurrentFormView'
import { ScenarioPersonalBestsView } from '@/components/analytics/ScenarioPersonalBestsView'
import { ScenarioTrendsView } from '@/components/analytics/ScenarioTrendsView'
import { SessionContextOverviewSummary } from '@/components/analytics/SessionContextOverviewSummary'
import { CollapsibleContentPanel } from '@/components/layout/CollapsibleContentPanel'
import { ContentPanel } from '@/components/layout/ContentPanel'
import { PageHeader } from '@/components/layout/HabitShell'
import { HumanPerformanceSummaryView } from '@/components/human-performance/HumanPerformanceSummaryView'
import { AimAnalyticsVisuals } from '@/components/visualizations/integration'
import { useHabitContext } from '@/contexts/HabitContext'
import { formatPersonalBestValue } from '@/lib/analytics/personal-best'
import {
  buildAimHabitPlatformSummaryFromData,
  resolveHabitArchetypeConfiguration,
} from '@/lib/archetypes'
import {
  presentCoachingInsights,
  presentEvaluationDashboard,
  presentHabitReadinessProfile,
} from '@/lib/archetypes/overview-presentation'
import { groupCategoryTrendSummaries } from '@/lib/analytics/category-trends'
import { filterPerformanceLogs } from '@/lib/analytics/consistency-only-logs'
import {
  buildHumanPerformanceProfile,
  generateGlobalInfluences,
  generatePerformanceAttributions,
} from '@/lib/human-performance'
import { useHabitSectionRedirect } from '@/hooks/useHabitSectionRedirect'
import { getTrainingIntentProfile } from '@/lib/training-intent'

export default function HabitAnalyticsPage() {
  const redirecting = useHabitSectionRedirect('analytics')

  if (redirecting) {
    return null
  }

  // Learning / Water / Sleep / Custom hide Analytics via route policy redirect.
  return <AimTrainingHabitAnalytics />
}

function AimTrainingHabitAnalytics() {
  const {
    habit,
    habitId,
    analyticsLoading,
    personalBests,
    scenarioPersonalBestGroups,
    categoryTrendSummaries,
    trendSummaries,
    categoryPerformanceRecords,
    scenarioPerformanceRecords,
    practiceBlocks,
    sessionContextOverviewItems,
    sessions,
    logs,
  } = useHabitContext()

  const { presentationReferenceDate: referenceDate } = useCanonicalTemporalContext()
  const { entries: dailyContextEntries } = useDailyContext(habitId)

  const archetypeConfig = useMemo(
    () => (habit ? resolveHabitArchetypeConfiguration(habit) : null),
    [habit]
  )
  const intentProfile = useMemo(
    () => getTrainingIntentProfile(archetypeConfig?.archetypeId),
    [archetypeConfig]
  )
  const { intent: trainingIntent } = useTrainingIntent(habitId, intentProfile.defaultIntent)

  const platformSummary = useMemo(() => {
    if (!habit || analyticsLoading) {
      return null
    }

    return buildAimHabitPlatformSummaryFromData({
      habit,
      sessions,
      logs,
      referenceDate,
      selectedIntent: trainingIntent,
      userDeclaredIntent: true,
    })
  }, [habit, sessions, logs, referenceDate, trainingIntent, analyticsLoading])

  const humanPerformanceProfile = useMemo(
    () =>
      buildHumanPerformanceProfile({
        logs,
        sessionContextOverview: sessionContextOverviewItems,
        dailyContextEntries,
        referenceDate,
      }),
    [logs, sessionContextOverviewItems, dailyContextEntries, referenceDate]
  )
  const globalPerformanceInfluences = useMemo(
    () => generateGlobalInfluences(humanPerformanceProfile),
    [humanPerformanceProfile]
  )

  const readinessProfile = useMemo(
    () =>
      platformSummary
        ? presentHabitReadinessProfile(platformSummary.habitReadiness)
        : null,
    [platformSummary]
  )
  const habitCoaching = platformSummary?.habitCoaching
  const evaluationDashboard = useMemo(
    () => (habitCoaching ? presentEvaluationDashboard(habitCoaching) : null),
    [habitCoaching]
  )
  const coachingInsights = useMemo(
    () => (habitCoaching ? presentCoachingInsights(habitCoaching) : []),
    [habitCoaching]
  )
  const performanceLogs = useMemo(() => filterPerformanceLogs(logs), [logs])
  const performanceAttributions = useMemo(
    () =>
      readinessProfile
        ? generatePerformanceAttributions({
            insights: coachingInsights,
            profile: humanPerformanceProfile,
            sessionContextOverview: sessionContextOverviewItems,
            dailyContextEntries,
            logs: performanceLogs,
          })
        : [],
    [
      coachingInsights,
      humanPerformanceProfile,
      sessionContextOverviewItems,
      dailyContextEntries,
      performanceLogs,
      readinessProfile,
    ]
  )
  const categoryGroups = useMemo(
    () => groupCategoryTrendSummaries(categoryTrendSummaries),
    [categoryTrendSummaries]
  )

  return (
    <>
      <PageHeader
        title="Analytics"
        description="Personal bests and performance trends at category and scenario level."
      />

      <ContentPanel
        title="Visual overview"
        description="Key trends and health at a glance. Detailed tables remain below."
      >
        <AimAnalyticsVisuals
          loading={analyticsLoading}
          sessions={sessions}
          categoryTrendSummaries={categoryTrendSummaries}
          categoryPerformanceRecords={categoryPerformanceRecords}
          logs={logs}
          referenceDate={referenceDate}
          habitSkill={platformSummary?.habitSkill}
          habitId={habitId}
          prescription={habitCoaching?.prescription}
        />
      </ContentPanel>

      <ContentPanel
        title="🏆 Personal Bests"
        description="Habit-wide best result per metric from imported sessions."
      >
        {analyticsLoading && (
          <p style={{ fontSize: 14, color: 'var(--accent)' }}>Loading personal bests…</p>
        )}

        {!analyticsLoading && personalBests.length === 0 && (
          <p style={{ fontSize: 14, color: 'var(--muted-foreground)' }}>
            Import sessions to see personal bests.
          </p>
        )}

        {!analyticsLoading && personalBests.length > 0 && (
          <ul
            style={{
              margin: 0,
              padding: 0,
              listStyle: 'none',
              fontSize: 14,
            }}
          >
            {personalBests.map((best) => (
              <li
                key={best.metricId}
                style={{
                  padding: '10px 12px',
                  marginBottom: 8,
                  borderRadius: 6,
                  background: 'var(--surface-muted)',
                  border: '1px solid var(--border)',
                }}
              >
                <strong>{best.metricName}</strong>
                {' — '}
                {formatPersonalBestValue(best)}
                {' — '}
                {best.scenarioName ?? 'Unlisted drill'}
                {' — '}
                {best.date}
              </li>
            ))}
          </ul>
        )}
      </ContentPanel>

      <ContentPanel
        title="🎯 Scenario Personal Bests"
        description="Best result per metric within each scenario."
      >
        {analyticsLoading && (
          <p style={{ fontSize: 14, color: 'var(--accent)' }}>Loading scenario personal bests…</p>
        )}

        {!analyticsLoading && scenarioPersonalBestGroups.length === 0 && (
          <p style={{ fontSize: 14, color: 'var(--muted-foreground)' }}>
            Import sessions to see scenario personal bests.
          </p>
        )}

        {!analyticsLoading && scenarioPersonalBestGroups.length > 0 && (
          <ScenarioPersonalBestsView groups={scenarioPersonalBestGroups} />
        )}
      </ContentPanel>

      <CollapsibleContentPanel
        title="📉 Category Current Form"
        description="Career records, recent 30-day peaks, and current form (last 5 session average) by category."
        defaultExpanded={false}
      >
        {analyticsLoading && (
          <p style={{ fontSize: 14, color: 'var(--accent)' }}>Loading category current form…</p>
        )}

        {!analyticsLoading && categoryPerformanceRecords.length === 0 && (
          <p style={{ fontSize: 14, color: 'var(--muted-foreground)' }}>
            Import sessions to see category current form.
          </p>
        )}

        {!analyticsLoading && categoryPerformanceRecords.length > 0 && (
          <CategoryCurrentFormView records={categoryPerformanceRecords} />
        )}
      </CollapsibleContentPanel>

      <CollapsibleContentPanel
        title="🎯 Scenario Current Form"
        description="Per-scenario performance tiers and gaps vs recent and career records."
        defaultExpanded={false}
      >
        {analyticsLoading && (
          <p style={{ fontSize: 14, color: 'var(--accent)' }}>Loading scenario current form…</p>
        )}

        {!analyticsLoading && scenarioPerformanceRecords.length === 0 && (
          <p style={{ fontSize: 14, color: 'var(--muted-foreground)' }}>
            Import sessions to see scenario current form.
          </p>
        )}

        {!analyticsLoading && scenarioPerformanceRecords.length > 0 && (
          <ScenarioCurrentFormView records={scenarioPerformanceRecords} />
        )}
      </CollapsibleContentPanel>

      <CollapsibleContentPanel
        title="🧩 Session Context & Warm-up"
        description="Practice blocks, warm-up patterns, peak timing, fatigue, and consistency."
        defaultExpanded={false}
      >
        {analyticsLoading && (
          <p style={{ fontSize: 14, color: 'var(--accent)' }}>
            Loading session context analytics…
          </p>
        )}

        {!analyticsLoading && practiceBlocks.length === 0 && (
          <p style={{ fontSize: 14, color: 'var(--muted-foreground)' }}>
            Import timestamped sessions to see session context analytics.
          </p>
        )}

        {!analyticsLoading && practiceBlocks.length > 0 && (
          <div style={{ display: 'grid', gap: 16 }}>
            <SessionContextOverviewSummary items={sessionContextOverviewItems} />
            <PracticeBlockInsightsView blocks={practiceBlocks} />
          </div>
        )}
      </CollapsibleContentPanel>

      <CollapsibleContentPanel
        title="Evaluation"
        description="Session evaluation signals and effectiveness trends."
        defaultExpanded={false}
      >
        {analyticsLoading || !evaluationDashboard ? (
          <p style={{ fontSize: 14, color: 'var(--muted-foreground)' }}>
            Evaluation is unavailable until coaching data is ready.
          </p>
        ) : (
          <EvaluationDashboardSummary dashboard={evaluationDashboard} />
        )}
      </CollapsibleContentPanel>

      <CollapsibleContentPanel
        title="Category summaries"
        description="Category-level performance exploration and comparative context."
        defaultExpanded={false}
      >
        {categoryGroups.length === 0 ? (
          <p style={{ fontSize: 14, color: 'var(--muted-foreground)' }}>
            Import sessions to see category summaries.
          </p>
        ) : (
          <CategorySummaryCards groups={categoryGroups} />
        )}
      </CollapsibleContentPanel>

      <CollapsibleContentPanel
        title="Human performance"
        description="Performance influence profile across context and training conditions."
        defaultExpanded={false}
      >
        <HumanPerformanceSummaryView
          profile={humanPerformanceProfile}
          globalInfluences={globalPerformanceInfluences}
        />
      </CollapsibleContentPanel>

      <CollapsibleContentPanel
        title="Performance Attribution"
        description="Probabilistic contributing factors linked to coaching insights."
        defaultExpanded={false}
      >
        {performanceAttributions.length === 0 ? (
          <p style={{ fontSize: 14, color: 'var(--muted-foreground)', margin: 0 }}>
            Attribution will appear when coaching insights detect performance changes.
          </p>
        ) : (
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.6 }}>
            {performanceAttributions.map((attribution) => (
              <li key={attribution.attributionId} style={{ marginBottom: 10 }}>
                <strong>{attribution.category}</strong> — {attribution.summary}
                <ul style={{ marginTop: 4 }}>
                  {attribution.factors.map((factor) => (
                    <li key={factor.factorId}>
                      {factor.label} ({factor.confidence} confidence)
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </CollapsibleContentPanel>

      <ContentPanel
        title="📊 Category Trends"
        description="Summarized view by skill category. Compare your last 5 sessions against the previous 5 within each category."
      >
        {analyticsLoading && (
          <p style={{ fontSize: 14, color: 'var(--accent)' }}>Loading category trends…</p>
        )}

        {!analyticsLoading && categoryTrendSummaries.length === 0 && (
          <p style={{ fontSize: 14, color: 'var(--muted-foreground)' }}>
            Import sessions to see category trend analysis.
          </p>
        )}

        {!analyticsLoading && categoryTrendSummaries.length > 0 && (
          <CategoryTrendsView summaries={categoryTrendSummaries} />
        )}
      </ContentPanel>

      <ContentPanel
        title="📈 Scenario Trends"
        description="Per scenario, compare your last 5 sessions against the previous 5."
      >
        {analyticsLoading && (
          <p style={{ fontSize: 14, color: 'var(--accent)' }}>Loading scenario trends…</p>
        )}

        {!analyticsLoading && trendSummaries.length === 0 && (
          <p style={{ fontSize: 14, color: 'var(--muted-foreground)' }}>
            Import sessions to see trend analysis.
          </p>
        )}

        {!analyticsLoading && trendSummaries.length > 0 && (
          <ScenarioTrendsView summaries={trendSummaries} />
        )}
      </ContentPanel>
    </>
  )
}
