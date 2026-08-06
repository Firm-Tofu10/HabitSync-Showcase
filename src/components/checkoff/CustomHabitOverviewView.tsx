'use client'

import { useMemo } from 'react'

import { SimpleCheckoffForm } from '@/components/checkoff/SimpleCheckoffForm'
import { HabitOverviewLayout } from '@/components/habits/HabitOverviewLayout'
import { RecentActivityTimeline } from '@/components/habits/RecentActivityTimeline'
import { ContentPanel } from '@/components/layout/ContentPanel'
import { PageHeader } from '@/components/layout/HabitShell'
import { useHabitContext } from '@/contexts/HabitContext'
import { useDeleteRecentActivityLog } from '@/hooks/useDeleteRecentActivityLog'
import { useEquivalentCheckoffRecentActivity } from '@/hooks/useEquivalentCheckoffRecentActivity'
import { useCanonicalTemporalContext } from '@/contexts/CanonicalTemporalContext'
import { useCapacityEvents } from '@/hooks/useCapacityEvents'
import { buildCustomCheckoffPlatformSummary } from '@/lib/archetypes/custom-platform-summary'
import { enrichPlatformSummariesWithAlternativeFulfillment } from '@/lib/habits/apply-alternative-fulfillment-to-summaries'
import { listAlternativeFulfillmentClusterMembers } from '@/lib/habits/alternative-fulfillment'
import { presentCheckoffHabitDayLogging } from '@/lib/presentation/checkoff-habit-day-logging'
import {
  formatSharedStreakContributionSection,
  resolveSharedStreakContribution,
} from '@/lib/presentation/alternative-fulfillment-dashboard'
import { PRESENTATION_TERMINOLOGY } from '@/lib/presentation/terminology'
import { HierarchicalStreakSummary } from '@/components/presentation/HierarchicalStreakSummary'
import {
  DashboardHero,
  DashboardMetricHero,
  DashboardSecondaryGrid,
  DashboardStat,
  DashboardStatStrip,
} from '@/components/layout/dashboard-layout'
import { CheckoffClusterVisualSummary } from '@/components/visualizations/integration/CheckoffClusterVisualSummary'

export function CustomHabitOverviewView() {
  const { habit, habits, logs, analyticsLoading, user } = useHabitContext()
  const temporal = useCanonicalTemporalContext()
  const referenceDate = temporal.presentationReferenceDate
  const { buildContext: buildCapacityContext } = useCapacityEvents(
    habit?.user_id ?? user?.id ?? null,
    temporal.capacityReferenceDate
  )
  const capacityContext = buildCapacityContext()
  const {
    groups,
    includesEquivalentActivity,
    loading,
    relationships,
    siblingLogsByHabitId,
    reloadEquivalentActivity,
  } = useEquivalentCheckoffRecentActivity({
    habit,
    habits,
    logs,
    userId: user?.id,
    currentHabitDay: referenceDate,
    analyticsLoading,
  })

  const clusterMemberIds = useMemo(() => {
    if (!habit) {
      return [] as string[]
    }
    return listAlternativeFulfillmentClusterMembers(habit.id, relationships)
  }, [habit, relationships])

  const focusContextReady = useMemo(() => {
    if (!habit) {
      return true
    }
    if (loading) {
      return false
    }
    if (clusterMemberIds.length < 2) {
      return true
    }
    // AF cluster: wait until every sibling's logs are present before claiming unanswered.
    return clusterMemberIds.every(
      (habitId) => habitId === habit.id || siblingLogsByHabitId.has(habitId)
    )
  }, [habit, loading, clusterMemberIds, siblingLogsByHabitId])

  const platformSummary = useMemo(() => {
    if (!habit) {
      return null
    }

    const localSummary = buildCustomCheckoffPlatformSummary({
      habit,
      logs,
      referenceDate,
      capacity: capacityContext,
    })

    if (clusterMemberIds.length < 2 || relationships.length === 0 || !focusContextReady) {
      return localSummary
    }

    const clusterHabits = habits.filter((entry) => clusterMemberIds.includes(entry.id))
    if (clusterHabits.length < 2) {
      return localSummary
    }

    const logsByHabitId = new Map(siblingLogsByHabitId)
    logsByHabitId.set(habit.id, logs)

    const summaries = clusterHabits.map((clusterHabit) => {
      if (clusterHabit.id === habit.id) {
        return localSummary
      }

      return buildCustomCheckoffPlatformSummary({
        habit: clusterHabit,
        logs: [...(logsByHabitId.get(clusterHabit.id) ?? [])],
        referenceDate,
        capacity: capacityContext,
      })
    })

    const enriched = enrichPlatformSummariesWithAlternativeFulfillment({
      summaries,
      habits: clusterHabits,
      relationships,
      logsByHabitId,
      referenceDate,
      capacity: capacityContext,
    })

    return enriched.find((summary) => summary.habitId === habit.id) ?? localSummary
  }, [
    habit,
    habits,
    logs,
    referenceDate,
    capacityContext,
    relationships,
    siblingLogsByHabitId,
    clusterMemberIds,
    focusContextReady,
  ])

  const { deleteLog, deletingLogId } = useDeleteRecentActivityLog({
    onDeleted: reloadEquivalentActivity,
  })

  const overviewPresentation = useMemo(() => {
    if (!habit) {
      return null
    }

    return presentCheckoffHabitDayLogging({
      logs,
      referenceDate,
      habitName: habit.name,
      archetypeConfig: habit.archetype_config,
      applyFocusObligation: true,
      focusContextReady,
      platformSummary,
    })
  }, [habit, logs, referenceDate, focusContextReady, platformSummary])

  const streakContribution = platformSummary
    ? resolveSharedStreakContribution(platformSummary)
    : null
  const contributionSection = streakContribution
    ? formatSharedStreakContributionSection(streakContribution)
    : null

  const clusterHistoryMembers = useMemo(() => {
    if (!habit) {
      return [] as { habitId: string; habitName: string }[]
    }
    if (clusterMemberIds.length >= 2) {
      return habits
        .filter((entry) => clusterMemberIds.includes(entry.id))
        .map((entry) => ({ habitId: entry.id, habitName: entry.name }))
    }
    return [{ habitId: habit.id, habitName: habit.name }]
  }, [habit, habits, clusterMemberIds])

  const clusterLogsByHabitId = useMemo(() => {
    if (!habit || clusterHistoryMembers.length === 0) {
      return null
    }
    const map = new Map(siblingLogsByHabitId)
    map.set(habit.id, logs)
    return map
  }, [habit, clusterHistoryMembers, siblingLogsByHabitId, logs])

  const shared = platformSummary?.sharedPresentation

  const platformStrip =
    platformSummary && shared && !loading ? (
      <DashboardStatStrip>
        <DashboardStat
          label={PRESENTATION_TERMINOLOGY.healthScore}
          value={
            <span style={{ color: shared.healthScoreColor }}>{shared.healthScore}</span>
          }
        />
        <DashboardStat label={PRESENTATION_TERMINOLOGY.health} value={shared.healthStateLabel} />
        <DashboardStat
          label={PRESENTATION_TERMINOLOGY.consistency}
          value={shared.consistencyRateLabel}
        />
        <DashboardStat
          label={PRESENTATION_TERMINOLOGY.streak}
          value={<HierarchicalStreakSummary presentation={shared.streak} compact />}
        />
        {shared.habitDayLabel ? (
          <DashboardStat label={PRESENTATION_TERMINOLOGY.habitDay} value={shared.habitDayLabel} />
        ) : null}
      </DashboardStatStrip>
    ) : null

  const statusHeader = (
    <PageHeader
      title={habit?.name ?? 'Habit'}
      description={
        overviewPresentation?.pageDescription ?? "Record today's outcome — Yes or No."
      }
    />
  )

  return (
    <HabitOverviewLayout
      status={
        streakContribution && contributionSection ? (
          <DashboardHero>
            <div className="dashboard-hero__primary">
              {statusHeader}
              <DashboardMetricHero
                value={
                  shared?.sharedStreak ? (
                    <HierarchicalStreakSummary
                      presentation={shared.sharedStreak}
                      qualifier={shared.sharedStreakLabel ?? undefined}
                      compact
                    />
                  ) : (
                    '—'
                  )
                }
                sublabel={
                  platformSummary?.alternativeFulfillment?.clusterLabel ??
                  'related habits'
                }
              />
            </div>
            {platformStrip}
            <DashboardSecondaryGrid>
              <DashboardStat
                label={contributionSection.title}
                value={
                  <div style={{ fontSize: 13, lineHeight: 1.45, fontWeight: 500 }}>
                    {contributionSection.lines.map((line) => (
                      <div key={line} style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {line}
                      </div>
                    ))}
                  </div>
                }
              />
            </DashboardSecondaryGrid>
          </DashboardHero>
        ) : (
          <DashboardHero>
            <div className="dashboard-hero__primary">{statusHeader}</div>
            {platformStrip}
          </DashboardHero>
        )
      }
      quickLog={
        <ContentPanel title={overviewPresentation?.panelTitle ?? 'Outcome'}>
          <SimpleCheckoffForm
            platformSummary={platformSummary}
            focusContextReady={focusContextReady}
            loggingPresentation={overviewPresentation ?? undefined}
          />
        </ContentPanel>
      }
      recentActivity={
        <RecentActivityTimeline
          groups={groups}
          loading={loading}
          currentHabitDay={referenceDate}
          onDeleteLog={deleteLog}
          deletingLogId={deletingLogId}
          description={
            includesEquivalentActivity
              ? 'Recent activity from this habit and its equivalent habits.'
              : 'Latest outcomes for quick verification.'
          }
        />
      }
      progress={
        clusterLogsByHabitId && clusterHistoryMembers.length >= 1 ? (
          <CheckoffClusterVisualSummary
            loading={
              loading ||
              analyticsLoading ||
              (clusterMemberIds.length >= 2 && !focusContextReady)
            }
            members={clusterHistoryMembers}
            logsByHabitId={clusterLogsByHabitId}
            referenceDate={referenceDate}
            clusterLabel={
              clusterMemberIds.length >= 2
                ? (platformSummary?.alternativeFulfillment?.clusterLabel ??
                  clusterHistoryMembers.map((member) => member.habitName).join(' + '))
                : habit?.name
            }
          />
        ) : undefined
      }
    />
  )
}
