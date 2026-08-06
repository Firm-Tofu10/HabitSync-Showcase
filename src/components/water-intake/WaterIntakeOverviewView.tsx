'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import { HabitCapacityStatusPanel } from '@/components/capacity/HabitCapacityStatusPanel'
import { CollapsibleContentPanel } from '@/components/layout/CollapsibleContentPanel'
import { ContentPanel } from '@/components/layout/ContentPanel'
import {
  DashboardBadge,
  DashboardHero,
  DashboardMetricHero,
  DashboardSecondaryGrid,
  DashboardStat,
  DashboardStatStrip,
} from '@/components/layout/dashboard-layout'
import { PageHeader } from '@/components/layout/HabitShell'
import { PersonalizationContextPanel } from '@/components/profile/PersonalizationContextPanel'
import { WaterVisualSummary } from '@/components/visualizations/integration'
import { useHabitContext } from '@/contexts/HabitContext'
import { usePersonalizationOptional } from '@/contexts/PersonalizationContext'
import { useTrainingIntent } from '@/hooks/useTrainingIntent'
import {
  buildWaterHabitPlatformSummaryFromData,
  getActivityArchetypeOrDefault,
  resolveHabitArchetypeConfiguration,
} from '@/lib/archetypes'
import { supabase } from '@/lib/supabase'
import { getTrainingIntentProfile } from '@/lib/training-intent'
import { HabitOverviewLayout } from '@/components/habits/HabitOverviewLayout'
import { getArchetypePresentation } from '@/lib/presentation/archetype-presentation'
import { HierarchicalStreakSummary } from '@/components/presentation/HierarchicalStreakSummary'
import { useCanonicalTemporalContext } from '@/contexts/CanonicalTemporalContext'
import { useCapacityEvents } from '@/hooks/useCapacityEvents'
import {
  buildHydrationTargetProfile,
  buildWaterIntakeAnalytics,
  DEFAULT_DAILY_GOAL_OZ,
  fetchWaterIntakeEntries,
  resolveDailyGoalOz,
  type WaterIntakeEntry,
} from '@/lib/water-intake'

import { WaterLogQuickForm } from './WaterLogQuickForm'
import { LoggingWithNotToday } from '@/components/logging/LoggingWithNotToday'
import { RecentActivityTimeline } from '@/components/habits/RecentActivityTimeline'
import { useDeleteRecentActivityLog } from '@/hooks/useDeleteRecentActivityLog'
import { buildRecentActivityForArchetype } from '@/lib/presentation/recent-activity-timeline'

const STATE_COLORS: Record<string, string> = {
  EXCELLENT: '#16a34a',
  ON_TRACK: '#2563eb',
  BELOW_TARGET: '#d97706',
  INCONSISTENT: '#dc2626',
}

export function WaterIntakeOverviewView() {
  const { habit, metrics, analyticsLoading } = useHabitContext()
  const [entries, setEntries] = useState<WaterIntakeEntry[]>([])
  const [entriesLoading, setEntriesLoading] = useState(true)

  const archetypeConfig = useMemo(
    () => (habit ? resolveHabitArchetypeConfiguration(habit) : null),
    [habit]
  )
  const archetype = getActivityArchetypeOrDefault(archetypeConfig?.archetypeId)
  const intentProfile = useMemo(
    () => getTrainingIntentProfile(archetypeConfig?.archetypeId),
    [archetypeConfig]
  )
  const { intent: trainingIntent, setIntent: setTrainingIntent } = useTrainingIntent(
    habit?.id ?? '',
    intentProfile.defaultIntent
  )

  const temporal = useCanonicalTemporalContext()
  const referenceDate = temporal.presentationReferenceDate
  const { buildContext: buildCapacityContext } = useCapacityEvents(
    habit?.user_id ?? null,
    temporal.capacityReferenceDate
  )
  const capacityContext = buildCapacityContext()
  const dailyGoalOz = useMemo(
    () => resolveDailyGoalOz(metrics, DEFAULT_DAILY_GOAL_OZ),
    [metrics]
  )

  const reloadEntries = useCallback(async () => {
    if (!habit) {
      return
    }

    setEntriesLoading(true)
    try {
      const data = await fetchWaterIntakeEntries(supabase, habit.id)
      setEntries(data)
    } catch (error) {
      console.error('fetchWaterIntakeEntries failed', error)
      setEntries([])
    } finally {
      setEntriesLoading(false)
    }
  }, [habit])

  useEffect(() => {
    reloadEntries()
  }, [reloadEntries])

  const { deleteLog, deletingLogId } = useDeleteRecentActivityLog({
    onDeleted: reloadEntries,
  })

  // Canonical Platform Summary owns Consistency / Health / platform Coaching
  // composition. Overview consumes that contract — it does not re-orchestrate
  // those engines (same FromData path Dashboard uses for water).
  const platformSummary = useMemo(() => {
    if (!habit) {
      return null
    }
    return buildWaterHabitPlatformSummaryFromData({
      habit,
      entries,
      metrics,
      referenceDate,
      selectedIntent: trainingIntent,
      userDeclaredIntent: true,
      capacity: capacityContext,
    })
  }, [habit, entries, metrics, referenceDate, trainingIntent, capacityContext])

  // Water-specific analytics (oz progress, hydration coaching profile, charts)
  // consume the Platform Summary Consistency result — no second CE evaluation.
  const analytics = useMemo(() => {
    if (!platformSummary) {
      return buildWaterIntakeAnalytics({
        entries,
        dailyGoalOz,
        referenceDate,
        trainingIntent,
      })
    }
    return buildWaterIntakeAnalytics({
      entries,
      dailyGoalOz,
      referenceDate,
      trainingIntent,
      consistency: platformSummary.habitConsistency,
    })
  }, [entries, dailyGoalOz, referenceDate, trainingIntent, platformSummary])

  const personalization = usePersonalizationOptional()

  const hydrationTarget = useMemo(() => {
    const slice = personalization?.context.archetypes.water_intake
    if (slice?.hydrationTarget) {
      return slice.hydrationTarget
    }
    return buildHydrationTargetProfile({})
  }, [personalization])

  const loading = analyticsLoading || entriesLoading
  const copy = getArchetypePresentation('water_intake')
  const shared = platformSummary?.sharedPresentation
  const overviewStreak = shared?.streak.compactLabel ?? '0 days'

  if (!habit) {
    return null
  }

  return (
    <HabitOverviewLayout
      status={
        <DashboardHero>
          <div className="dashboard-hero__primary">
            <PageHeader
              title={habit.name}
              description={`${archetype.name} — ${archetype.tagline}`}
            />
            <HabitCapacityStatusPanel habitId={habit.id} capacityContext={capacityContext} />
            {loading ? (
              <p style={{ color: 'var(--muted-foreground)', margin: 0 }}>Loading…</p>
            ) : (
              <DashboardMetricHero
                value={analytics.coaching.todayIntakeOz}
                unit={`/ ${analytics.coaching.dailyGoalOz} oz`}
                sublabel={`${analytics.coaching.goalCompletionPercent}% of daily goal · ${overviewStreak}`}
                progressPercent={analytics.coaching.goalCompletionPercent}
              />
            )}
          </div>
          {!loading && platformSummary && shared ? (
            <DashboardStatStrip>
              <DashboardStat
                label="Health Score"
                value={
                  <span style={{ color: shared.healthScoreColor }}>
                    {shared.healthScore}
                  </span>
                }
              />
              <DashboardStat label="Health" value={shared.healthStateLabel} />
              <DashboardStat label="Consistency" value={shared.consistencyRateLabel} />
              <DashboardStat
                label="Streak"
                value={<HierarchicalStreakSummary presentation={shared.streak} compact />}
              />
              {shared.habitDayLabel ? (
                <DashboardStat label="Habit Day" value={shared.habitDayLabel} />
              ) : null}
              <DashboardStat
                label="Hydration today"
                value={
                  <DashboardBadge
                    label={analytics.coaching.stateLabel}
                    color={STATE_COLORS[analytics.coaching.state] ?? 'var(--accent)'}
                  />
                }
              />
              <DashboardStat label="Weekly hits" value={`${analytics.snapshot.weeklyHitRate}%`} />
              <DashboardStat label="Avg daily" value={`${analytics.snapshot.averageDailyOz} oz`} />
              <DashboardStat label="Target" value={`${hydrationTarget.recommendedDailyOz} oz`} />
            </DashboardStatStrip>
          ) : null}
          {!loading && shared?.coachingPrimarySummary ? (
            <p style={{ margin: '12px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>
              {shared.coachingPrimarySummary}
              {shared.coachingFocus ? ` · Focus: ${shared.coachingFocus}` : ''}
            </p>
          ) : null}
        </DashboardHero>
      }
      quickLog={
        <ContentPanel
          variant="compact"
          title="Log water"
          description="Quick-add hydration — multiple logs per day are supported."
        >
          <LoggingWithNotToday onLogged={reloadEntries}>
            <WaterLogQuickForm onLogged={reloadEntries} />
          </LoggingWithNotToday>
        </ContentPanel>
      }
      recentActivity={
        <RecentActivityTimeline
          items={buildRecentActivityForArchetype({
            archetypeId: 'water_intake',
            waterEntries: entries,
          })}
          loading={loading}
          currentHabitDay={referenceDate}
          onDeleteLog={deleteLog}
          deletingLogId={deletingLogId}
        />
      }
      progress={
        <WaterVisualSummary
          loading={loading}
          analytics={analytics}
          entries={entries}
          referenceDate={referenceDate}
          intent={trainingIntent}
          supportedIntents={intentProfile.supportedIntents}
          intentAliases={intentProfile.intentAliases}
          onIntentChange={setTrainingIntent}
        />
      }
      analytics={
        <CollapsibleContentPanel
          title={copy.evaluationPanelTitle}
          description={copy.evaluationPanelDescription}
          defaultExpanded={false}
        >
          <DashboardSecondaryGrid>
            <DashboardStat
              label="Health state"
              value={shared?.healthStateLabel ?? '—'}
              emphasis
            />
            <DashboardStat
              label="Form"
              value={shared?.formLabel ?? analytics.currentForm.status}
              emphasis
            />
            <DashboardStat
              label="Goal completion rate"
              value={`${analytics.evaluation.goalCompletionRate}%`}
            />
            <DashboardStat
              label="Weekly consistency"
              value={`${analytics.evaluation.weeklyConsistency}%`}
            />
            <DashboardStat
              label="Streak maintenance"
              value={`${analytics.evaluation.streakMaintenanceDays} days`}
            />
            <DashboardStat
              label="Follow-through"
              value={`${analytics.evaluation.recommendationFollowThroughRate}%`}
            />
          </DashboardSecondaryGrid>
          <p style={{ margin: '14px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>
            Hydration effectiveness: {analytics.evaluation.effectivenessScore} (
            {analytics.evaluation.formula})
          </p>
        </CollapsibleContentPanel>
      }
      footer={<PersonalizationContextPanel archetypeId="water_intake" />}
    />
  )
}
