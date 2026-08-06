'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import { HabitCapacityStatusPanel } from '@/components/capacity/HabitCapacityStatusPanel'
import { HabitOverviewLayout } from '@/components/habits/HabitOverviewLayout'
import { RecentActivityTimeline } from '@/components/habits/RecentActivityTimeline'
import { ContentPanel } from '@/components/layout/ContentPanel'
import {
  DashboardHero,
  DashboardMetricHero,
  DashboardSecondaryGrid,
  DashboardStat,
  DashboardStatStrip,
} from '@/components/layout/dashboard-layout'
import { PageHeader } from '@/components/layout/HabitShell'
import { LoggingWithNotToday } from '@/components/logging/LoggingWithNotToday'
import { useCanonicalTemporalContext } from '@/contexts/CanonicalTemporalContext'
import { useHabitContext } from '@/contexts/HabitContext'
import { useCapacityEvents } from '@/hooks/useCapacityEvents'
import { useDeleteRecentActivityLog } from '@/hooks/useDeleteRecentActivityLog'
import { fetchLogsForDisplay } from '@/lib/analytics/fetch-sessions'
import type { LogDisplayRecord } from '@/lib/analytics/types'
import {
  buildSleepHabitPlatformSummaryFromData,
  getActivityArchetypeOrDefault,
  resolveHabitArchetypeConfiguration,
} from '@/lib/archetypes'
import { HierarchicalStreakSummary } from '@/components/presentation/HierarchicalStreakSummary'
import { getArchetypePresentation } from '@/lib/presentation/archetype-presentation'
import { buildRecentActivityForArchetype } from '@/lib/presentation/recent-activity-timeline'
import {
  DEFAULT_NIGHTLY_GOAL_HOURS,
  fetchSleepEntries,
  type SleepEntry,
} from '@/lib/sleep'
import { supabase } from '@/lib/supabase'

import { SleepLogQuickForm } from './SleepLogQuickForm'
import { CollapsibleContentPanel } from '@/components/layout/CollapsibleContentPanel'

function averageRecentSleepHours(entries: SleepEntry[], referenceDate: string, days: number): number | null {
  const cutoff = entries
    .filter((entry) => entry.date <= referenceDate)
    .sort((left, right) => right.date.localeCompare(left.date))
    .slice(0, days)

  if (cutoff.length === 0) {
    return null
  }

  const total = cutoff.reduce((sum, entry) => sum + entry.durationHours, 0)
  return Math.round((total / cutoff.length) * 10) / 10
}

function lastNightHours(entries: SleepEntry[], referenceDate: string): number | null {
  const match = entries.find((entry) => entry.date === referenceDate)
  if (match) {
    return match.durationHours
  }
  const prior = [...entries]
    .filter((entry) => entry.date < referenceDate)
    .sort((left, right) => right.date.localeCompare(left.date))[0]
  return prior?.durationHours ?? null
}

export function SleepOverviewView() {
  const { habit, refreshHabits } = useHabitContext()
  const temporal = useCanonicalTemporalContext()
  const referenceDate = temporal.presentationReferenceDate
  const { buildContext: buildCapacityContext } = useCapacityEvents(
    habit?.user_id ?? null,
    temporal.capacityReferenceDate
  )
  const capacityContext = buildCapacityContext()

  const [entries, setEntries] = useState<SleepEntry[]>([])
  const [logs, setLogs] = useState<LogDisplayRecord[]>([])
  const [loading, setLoading] = useState(true)

  const archetypeConfig = useMemo(
    () => (habit ? resolveHabitArchetypeConfiguration(habit) : null),
    [habit]
  )
  const archetype = getActivityArchetypeOrDefault(archetypeConfig?.archetypeId)

  const reloadEntries = useCallback(async () => {
    if (!habit) {
      return
    }

    setLoading(true)
    try {
      const [sleepEntries, displayLogs] = await Promise.all([
        fetchSleepEntries(supabase, habit.id),
        fetchLogsForDisplay(supabase, habit.id),
      ])
      setEntries(sleepEntries)
      setLogs(displayLogs)
    } catch (error) {
      console.error('Sleep overview reload failed', error)
      setEntries([])
      setLogs([])
    } finally {
      setLoading(false)
    }
  }, [habit])

  useEffect(() => {
    void reloadEntries()
  }, [reloadEntries])

  useEffect(() => {
    const refreshOnFocus = () => {
      if (document.visibilityState === 'hidden') {
        return
      }
      void refreshHabits()
      void reloadEntries()
    }

    window.addEventListener('focus', refreshOnFocus)
    document.addEventListener('visibilitychange', refreshOnFocus)
    return () => {
      window.removeEventListener('focus', refreshOnFocus)
      document.removeEventListener('visibilitychange', refreshOnFocus)
    }
  }, [refreshHabits, reloadEntries])

  // Canonical Platform Summary owns Consistency / Health / platform Coaching.
  // Same FromData composition Dashboard uses for sleep.
  const platformSummary = useMemo(() => {
    if (!habit) {
      return null
    }
    return buildSleepHabitPlatformSummaryFromData({
      habit,
      logs,
      referenceDate,
      capacity: capacityContext,
    })
  }, [habit, logs, referenceDate, capacityContext])

  const recentActivity = useMemo(
    () => buildRecentActivityForArchetype({ archetypeId: 'sleep', sleepEntries: entries }),
    [entries]
  )

  const { deleteLog, deletingLogId } = useDeleteRecentActivityLog({
    onDeleted: reloadEntries,
  })

  const copy = getArchetypePresentation('sleep')
  const tonightHours = lastNightHours(entries, referenceDate)
  const avgHours = averageRecentSleepHours(entries, referenceDate, 7)
  const shared = platformSummary?.sharedPresentation
  const overviewStreak = shared?.streak.compactLabel ?? '0 days'
  const goalHours = DEFAULT_NIGHTLY_GOAL_HOURS
  const progressPercent =
    tonightHours !== null ? Math.min(100, Math.round((tonightHours / goalHours) * 100)) : 0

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
                value={tonightHours ?? '—'}
                unit={tonightHours !== null ? 'h' : undefined}
                sublabel={
                  tonightHours !== null
                    ? `${progressPercent}% of ${goalHours}h goal · ${overviewStreak}`
                    : `Log tonight · ${overviewStreak}`
                }
                progressPercent={progressPercent}
              />
            )}
          </div>
          {!loading && platformSummary && shared ? (
            <DashboardStatStrip>
              <DashboardStat
                label="Health Score"
                value={
                  <span style={{ color: shared.healthScoreColor }}>{shared.healthScore}</span>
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
                label="7-night avg"
                value={avgHours !== null ? `${avgHours}h` : '—'}
              />
              <DashboardStat label="Goal" value={`${goalHours}h`} />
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
        <ContentPanel title="Log sleep" description="Hours matter; precision does not.">
          <LoggingWithNotToday onLogged={() => void reloadEntries()}>
            <SleepLogQuickForm onLogged={() => void reloadEntries()} />
          </LoggingWithNotToday>
        </ContentPanel>
      }
      recentActivity={
        <RecentActivityTimeline
          items={recentActivity}
          loading={loading}
          currentHabitDay={referenceDate}
          onDeleteLog={deleteLog}
          deletingLogId={deletingLogId}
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
              value={shared?.formLabel ?? '—'}
              emphasis
            />
            <DashboardStat
              label="Attendance (30d)"
              value={
                platformSummary
                  ? `${Math.round(platformSummary.habitConsistency.attendanceRate30d * 100)}%`
                  : '—'
              }
            />
            <DashboardStat
              label="Long-term consistency"
              value={
                platformSummary
                  ? `${Math.round(platformSummary.habitConsistency.longTermConsistencyScore * 100)}%`
                  : '—'
              }
            />
            <DashboardStat
              label="Active days this week"
              value={platformSummary?.habitConsistency.activeDaysThisWeek ?? '—'}
            />
            <DashboardStat
              label="7-night avg"
              value={avgHours !== null ? `${avgHours}h` : '—'}
            />
          </DashboardSecondaryGrid>
        </CollapsibleContentPanel>
      }
    />
  )
}
