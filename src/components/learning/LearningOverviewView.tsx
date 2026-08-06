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
import { LearningVisualSummary } from '@/components/visualizations/integration'
import { useHabitContext } from '@/contexts/HabitContext'
import { useTrainingIntent } from '@/hooks/useTrainingIntent'
import {
  buildLearningHabitPlatformSummaryFromData,
  getActivityArchetypeOrDefault,
  resolveHabitArchetypeConfiguration,
} from '@/lib/archetypes'
import { PRESENTATION_TERMINOLOGY } from '@/lib/presentation/terminology'
import {
  buildLearningAnalytics,
  fetchStudySessions,
  resolveWeeklyStudyGoalMinutes,
  type StudySessionEntry,
} from '@/lib/learning'
import { HabitOverviewLayout } from '@/components/habits/HabitOverviewLayout'
import { getArchetypePresentation } from '@/lib/presentation/archetype-presentation'
import { HierarchicalStreakSummary } from '@/components/presentation/HierarchicalStreakSummary'
import { presentLearningExpectationProgress } from '@/lib/presentation/learning-expectation-progress'
import { useCanonicalTemporalContext } from '@/contexts/CanonicalTemporalContext'
import { useCapacityEvents } from '@/hooks/useCapacityEvents'
import { supabase } from '@/lib/supabase'
import { getTrainingIntentProfile } from '@/lib/training-intent'

import { StudyLogForm } from './StudyLogForm'
import { LoggingWithNotToday } from '@/components/logging/LoggingWithNotToday'
import { RecentActivityTimeline } from '@/components/habits/RecentActivityTimeline'
import { useDeleteRecentActivityLog } from '@/hooks/useDeleteRecentActivityLog'
import { buildRecentActivityForArchetype } from '@/lib/presentation/recent-activity-timeline'

const STATE_COLORS: Record<string, string> = {
  BUILDING_MOMENTUM: '#2563eb',
  CONSISTENT: '#16a34a',
  STALLED: '#dc2626',
  INTENSIVE_PROGRESS: '#7c3aed',
  RECOVERY: '#d97706',
}

export function LearningOverviewView() {
  const { habit, metrics } = useHabitContext()
  const [sessions, setSessions] = useState<StudySessionEntry[]>([])
  const [loading, setLoading] = useState(true)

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
  const weeklyGoal = useMemo(() => {
    if (!habit) {
      return 0
    }
    return resolveWeeklyStudyGoalMinutes({
      habitName: habit.name,
      archetypeConfig: habit.archetype_config,
    })
  }, [habit])

  const reloadSessions = useCallback(async () => {
    if (!habit) {
      return
    }
    setLoading(true)
    try {
      setSessions(await fetchStudySessions(supabase, habit.id))
    } catch (error) {
      console.error('fetchStudySessions failed', error)
      setSessions([])
    } finally {
      setLoading(false)
    }
  }, [habit])

  useEffect(() => {
    reloadSessions()
  }, [reloadSessions])

  const { deleteLog, deletingLogId } = useDeleteRecentActivityLog({
    onDeleted: reloadSessions,
  })

  const analytics = useMemo(
    () =>
      buildLearningAnalytics({
        sessions,
        weeklyStudyGoalMinutes: weeklyGoal,
        referenceDate,
        trainingIntent,
      }),
    [sessions, weeklyGoal, referenceDate, trainingIntent]
  )
  const platformSummary = useMemo(() => {
    if (!habit) {
      return null
    }
    return buildLearningHabitPlatformSummaryFromData({
      habit,
      sessions,
      metrics,
      referenceDate,
      selectedIntent: trainingIntent,
      userDeclaredIntent: true,
      capacity: capacityContext,
    })
  }, [habit, sessions, metrics, referenceDate, trainingIntent, capacityContext])

  if (!habit) {
    return null
  }

  const weeklyProgress = presentLearningExpectationProgress({
    habitName: habit.name,
    archetypeConfig: habit.archetype_config,
    weeklyStudyMinutes: analytics.snapshot.weeklyStudyMinutes,
    studyDaysThisWeek: analytics.snapshot.studyDaysThisWeek,
    expectationEvaluation: platformSummary?.habitHealth?.expectationEvaluation,
  })
  const shared = platformSummary?.sharedPresentation
  const copy = getArchetypePresentation('learning')

  return (
    <HabitOverviewLayout
      status={
        <DashboardHero>
          <div className="dashboard-hero__primary">
            <PageHeader title={habit.name} description={`${archetype.name} — ${archetype.tagline}`} />
            {habit ? (
              <HabitCapacityStatusPanel habitId={habit.id} capacityContext={capacityContext} />
            ) : null}
            {loading ? (
              <p style={{ color: 'var(--muted-foreground)', margin: 0 }}>Loading…</p>
            ) : (
              <DashboardMetricHero
                value={analytics.snapshot.todayStudyMinutes}
                unit="min today"
                sublabel={weeklyProgress.heroSublabel}
                progressPercent={weeklyProgress.percent}
                clampProgressBar={false}
              />
            )}
          </div>
          {!loading && (
            <DashboardStatStrip>
              {shared ? (
                <DashboardStat
                  label={PRESENTATION_TERMINOLOGY.healthScore}
                  value={
                    <span style={{ color: shared.healthScoreColor }}>{shared.healthScore}</span>
                  }
                />
              ) : null}
              <DashboardStat
                label={PRESENTATION_TERMINOLOGY.health}
                value={shared?.healthStateLabel ?? '—'}
              />
              <DashboardStat
                label={PRESENTATION_TERMINOLOGY.consistency}
                value={
                  shared?.consistencyRateLabel ?? `${analytics.snapshot.consistencyScore}%`
                }
              />
              <DashboardStat
                label={PRESENTATION_TERMINOLOGY.streak}
                value={
                  shared ? (
                    <HierarchicalStreakSummary presentation={shared.streak} compact />
                  ) : (
                    '—'
                  )
                }
              />
              {shared?.habitDayLabel ? (
                <DashboardStat
                  label={PRESENTATION_TERMINOLOGY.habitDay}
                  value={shared.habitDayLabel}
                />
              ) : null}
              <DashboardStat
                label={PRESENTATION_TERMINOLOGY.studyToday}
                value={
                  <DashboardBadge
                    label={analytics.coaching.stateLabel}
                    color={
                      STATE_COLORS[analytics.coaching.state] ?? 'var(--accent)'
                    }
                  />
                }
              />
              <DashboardStat
                label="Lessons rate"
                value={`${analytics.currentForm.lessonCompletionRate}%`}
              />
            </DashboardStatStrip>
          )}
        </DashboardHero>
      }
      quickLog={
        <ContentPanel
          variant="hero"
          title="Study logging"
          description="Track courses, certifications, Boot.dev, and technical topics."
        >
          <LoggingWithNotToday onLogged={reloadSessions}>
            <StudyLogForm onLogged={reloadSessions} />
          </LoggingWithNotToday>
        </ContentPanel>
      }
      recentActivity={
        <RecentActivityTimeline
          items={buildRecentActivityForArchetype({ archetypeId: 'learning', sessions })}
          loading={loading}
          currentHabitDay={referenceDate}
          onDeleteLog={deleteLog}
          deletingLogId={deletingLogId}
        />
      }
      progress={
        <LearningVisualSummary
          loading={loading}
          analytics={analytics}
          sessions={sessions}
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
              label="Weekly study time"
              value={`${analytics.evaluation.weeklyStudyMinutes} min`}
              emphasis
            />
            <DashboardStat
              label="Consistency score"
              value={
                shared?.consistencyRateLabel ?? `${analytics.evaluation.consistencyScore}%`
              }
              emphasis
            />
            <DashboardStat
              label="Lesson completion rate"
              value={`${analytics.evaluation.completionRate}%`}
            />
            <DashboardStat
              label="Follow-through"
              value={`${analytics.evaluation.followThroughScore}%`}
            />
            <DashboardStat
              label="Projects this week"
              value={analytics.evaluation.projectsCompleted}
            />
          </DashboardSecondaryGrid>
          <p style={{ margin: '14px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>
            Study effectiveness: {analytics.evaluation.effectivenessScore}/100 ({analytics.evaluation.formula})
          </p>
        </CollapsibleContentPanel>
      }
      footer={<PersonalizationContextPanel archetypeId="learning" />}
    />
  )
}
