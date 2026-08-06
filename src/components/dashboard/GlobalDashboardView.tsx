'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { CapacityEventBanner } from '@/components/capacity/CapacityEventBanner'
import { DashboardCompactHabitCard } from '@/components/dashboard/DashboardCompactHabitCard'
import { DashboardGoalSection } from '@/components/dashboard/DashboardGoalSection'
import { DashboardExpectationDebugPanel } from '@/components/dashboard/DashboardExpectationDebugPanel'
import { DashboardTodaysContextCard } from '@/components/dashboard/DashboardTodaysContextCard'
import { DashboardQuickActions } from '@/components/dashboard/DashboardQuickActions'
import { DashboardTodaysFocusSection } from '@/components/dashboard/DashboardTodaysFocusSection'
import { useCanonicalTemporalContext } from '@/contexts/CanonicalTemporalContext'
import { useCapacityEvents } from '@/hooks/useCapacityEvents'
import {
  presentGoalDashboardIndexForToday,
} from '@/lib/alpha/portfolio-cadence-presentation'
import {
  listActiveCapacityEvents,
  resolvePrimaryActiveCapacityEvent,
  type CapacityEvent,
} from '@/lib/capacity'
import { VacationModeHeaderIndicator } from '@/components/dashboard/VacationModeHeaderIndicator'
import {
  DashboardHero,
  DashboardStat,
  DashboardStatStrip,
  OverviewDashboard,
} from '@/components/layout/dashboard-layout'
import { buildCanonicalEnrichedPlatformSummaries } from '@/lib/archetypes/build-canonical-enriched-platform-summaries'
import { type HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import type { Database } from '@/lib/database.types'
import { createSupabaseGoalRepository } from '@/lib/goals'
import { composeGoalDashboardIndex } from '@/lib/goals/goal-dashboard'
import { loadGoalsOrganizationState } from '@/lib/goals/organization'
import { buildDashboardRelationshipBadgeMap } from '@/lib/habits/habit-relationship-presentation'
import type { DashboardRelationshipBadge } from '@/lib/habits/habit-relationship-presentation'
import type { HabitRelationship } from '@/lib/habits/habit-relationship-types'
import { createSupabaseHabitRelationshipRepository } from '@/lib/habits/supabase-habit-relationship-repository'
import { habitHasDashboardActivity } from '@/lib/presentation/dashboard-habit-card'
import {
  buildDashboardGoalSections,
  buildUnassignedDashboardHabits,
} from '@/lib/presentation/dashboard-ia'
import { assembleDashboardFocusPipeline } from '@/lib/presentation/dashboard-focus-pipeline'
import {
  analyzeDashboardFocusPropsIntegrity,
  logDashboardFocusPropsIntegrity,
} from '@/lib/debug/dashboard-focus-props-integrity'
import { printDashboardPipelineTrace, traceDashboardPipeline } from '@/lib/debug/dashboard-pipeline-trace'
import { DashboardSection } from '@/components/dashboard/DashboardSection'
import { formatCurrentHabitDayLabel } from '@/lib/presentation/habit-day-reference'
import {
  PresentationGuidedEmptyState,
  PresentationLoadingState,
} from '@/lib/presentation/presentation-states'
import {
  dashboardHabitGridStyle,
  dashboardSectionSubtitleStyle,
  dashboardSectionTitleStyle,
} from '@/lib/presentation/dashboard-ui'
import { PRESENTATION_TERMINOLOGY } from '@/lib/presentation/terminology'
import { supabase } from '@/lib/supabase'

type HabitRow = Database['public']['Tables']['habits']['Row']

export function GlobalDashboardView({
  habits,
  userEmail,
  userId,
  capacityEvents: capacityEventsProp,
  onHabitsChange,
  onCapacityChanged,
}: {
  habits: HabitRow[]
  userEmail?: string
  userId: string
  /**
   * Shared capacity events from the home page Vacation panel.
   * When provided, the dashboard uses this list instead of a second fetch —
   * so schedule/complete refreshes Focus and the banner immediately.
   */
  capacityEvents?: readonly CapacityEvent[]
  /** Called when Create Habit succeeds from Today's Context. */
  onHabitsChange?: (habits: HabitRow[]) => void
  /** Called when vacation/capacity schedule changes from Today's Context. */
  onCapacityChanged?: () => void
}) {
  const [summaries, setSummaries] = useState<HabitPlatformSummary[]>([])
  const [goalIndex, setGoalIndex] = useState<ReturnType<typeof composeGoalDashboardIndex> | null>(
    null
  )
  const [relationshipBadgesByHabitId, setRelationshipBadgesByHabitId] = useState<
    Map<string, DashboardRelationshipBadge[]>
  >(new Map())
  const [relationships, setRelationships] = useState<HabitRelationship[]>([])
  const [loading, setLoading] = useState(true)
  const hasPresentedDashboardRef = useRef(false)

  const temporal = useCanonicalTemporalContext()
  const referenceDate = temporal.presentationReferenceDate
  const capacityReferenceDate = temporal.capacityReferenceDate
  const calendarTodayDateKey = temporal.calendarTodayDateKey
  const settings = temporal.timeSettings
  const habitDayLabel = formatCurrentHabitDayLabel(referenceDate, calendarTodayDateKey)
  const ownsCapacityFetch = capacityEventsProp === undefined
  const {
    events: fetchedCapacityEvents,
    buildContext: buildFetchedCapacityContext,
    reload: reloadCapacityEvents,
  } = useCapacityEvents(ownsCapacityFetch ? userId : null, capacityReferenceDate)
  const capacityEvents = capacityEventsProp ?? fetchedCapacityEvents
  const buildCapacityContext = useCallback(
    (habitGoalMap: Record<string, string> = {}) =>
      ownsCapacityFetch
        ? buildFetchedCapacityContext(habitGoalMap)
        : {
            referenceDate: capacityReferenceDate,
            events: capacityEvents,
            habitGoalMap,
          },
    [
      ownsCapacityFetch,
      buildFetchedCapacityContext,
      capacityReferenceDate,
      capacityEvents,
    ]
  )
  const repository = useMemo(() => createSupabaseGoalRepository(supabase), [])
  const relationshipRepository = useMemo(
    () => createSupabaseHabitRelationshipRepository(supabase),
    []
  )

  const activeHabits = useMemo(
    () => habits.filter((habit) => habit.is_active !== false),
    [habits]
  )

  const reloadSummaries = useCallback(async () => {
    if (habits.length === 0) {
      setSummaries([])
      setGoalIndex(null)
      setRelationshipBadgesByHabitId(new Map())
      setRelationships([])
      hasPresentedDashboardRef.current = false
      setLoading(false)
      return
    }

    // Soft refresh: keep Today's Focus mounted so Remaining Focus page position
    // survives Habit Day completion without a full-page loading flash.
    if (!hasPresentedDashboardRef.current) {
      setLoading(true)
    }
    try {
      // Organization/relationships resolve first — the capacity context they
      // enable (habitGoalMap) is required to wire real vacation pauses into
      // the Consistency Engine's canonical Streak (Contract C9), so platform
      // summaries can no longer build fully in parallel with these.
      const [organization, relationships] = await Promise.all([
        loadGoalsOrganizationState(repository, supabase, userId),
        relationshipRepository.listForUser(userId),
      ])
      const capacityForSummaries = buildCapacityContext(organization.habitGoalMap)

      // Canonical Platform Summary pipeline (shared with Goals) — Capacity before
      // builders, then Habit Day + AF enrichment. Do not rebuild capacity-blind.
      const { summaries: enrichedSummaries } = await buildCanonicalEnrichedPlatformSummaries({
        supabase,
        habits,
        referenceDate,
        capacity: capacityForSummaries,
        relationships,
      })

      const index = composeGoalDashboardIndex({
        goals: organization.goals,
        habitRows: habits,
        habitGoalMap: organization.habitGoalMap,
        platformSummaries: enrichedSummaries,
        referenceDate,
        capacity: capacityForSummaries,
      })

      setSummaries(enrichedSummaries)
      setGoalIndex(index)
      setRelationships(relationships)
      setRelationshipBadgesByHabitId(buildDashboardRelationshipBadgeMap(relationships, habits))
      hasPresentedDashboardRef.current = true
    } catch (error) {
      console.error('GlobalDashboardView reload failed', error)
      setSummaries([])
      setGoalIndex(null)
      setRelationshipBadgesByHabitId(new Map())
      setRelationships([])
      hasPresentedDashboardRef.current = false
    } finally {
      setLoading(false)
    }
  }, [buildCapacityContext, habits, referenceDate, repository, relationshipRepository, userId])

  const capacityContext = useMemo(
    () =>
      buildCapacityContext(
        goalIndex
          ? Object.fromEntries(
              goalIndex.summaries.flatMap((portfolio) =>
                portfolio.members.map((member) => [member.habitId, portfolio.goal.id])
              )
            )
          : {}
      ),
    [buildCapacityContext, goalIndex]
  )

  const activeCapacityEvent = useMemo(
    () => resolvePrimaryActiveCapacityEvent(capacityContext),
    [capacityContext]
  )

  // Header indicator: reflects active vacation status only (presentation-only,
  // reuses the same active-event detection as CapacityEventBanner).
  const activeVacationEvent = useMemo(
    () =>
      listActiveCapacityEvents(capacityContext.events, capacityContext.referenceDate).find(
        (event) => event.type === 'vacation'
      ) ?? null,
    [capacityContext]
  )

  const handleReload = useCallback(() => {
    void reloadSummaries()
    if (ownsCapacityFetch) {
      void reloadCapacityEvents()
    }
  }, [ownsCapacityFetch, reloadCapacityEvents, reloadSummaries])

  const handleCapacityChanged = useCallback(() => {
    if (ownsCapacityFetch) {
      void reloadCapacityEvents()
    }
    onCapacityChanged?.()
    void reloadSummaries()
  }, [ownsCapacityFetch, onCapacityChanged, reloadCapacityEvents, reloadSummaries])

  const handleHabitsCreated = useCallback(
    (nextHabits: HabitRow[]) => {
      onHabitsChange?.(nextHabits)
      void reloadSummaries()
    },
    [onHabitsChange, reloadSummaries]
  )

  useEffect(() => {
    void reloadSummaries()
  }, [reloadSummaries])

  const dashboardFocusPipeline = useMemo(
    () =>
      assembleDashboardFocusPipeline({
        summaries,
        habits,
        activeHabits,
        goalIndex,
        relationships,
        referenceDate,
        timezone: settings.timezone,
        capacity: capacityContext,
      }),
    [
      summaries,
      habits,
      activeHabits,
      goalIndex,
      relationships,
      referenceDate,
      settings.timezone,
      capacityContext,
    ]
  )

  const todaySummaries = dashboardFocusPipeline.todaySummaries
  const navigableSummaries = dashboardFocusPipeline.navigableSummaries
  const vacationOptionalNavigable = dashboardFocusPipeline.vacationOptionalNavigable
  const todaysFocusPresentation = dashboardFocusPipeline.todaysFocusPresentation

  const averageHealth = useMemo(() => {
    const scoredSummaries = todaySummaries.filter((item) => habitHasDashboardActivity(item))
    if (scoredSummaries.length === 0) {
      return null
    }
    const total = scoredSummaries.reduce(
      (sum, item) => sum + item.habitHealth.healthScore,
      0
    )
    return Math.round(total / scoredSummaries.length)
  }, [todaySummaries])

  const todayGoalIndex = useMemo(
    () =>
      goalIndex
        ? presentGoalDashboardIndexForToday(
            goalIndex,
            habits,
            referenceDate,
            settings.timezone,
            capacityContext
          )
        : null,
    [goalIndex, habits, referenceDate, settings.timezone, capacityContext]
  )

  useEffect(() => {
    if (process.env.NODE_ENV !== 'development' || loading || navigableSummaries.length === 0) {
      return
    }

    const integrityReport = analyzeDashboardFocusPropsIntegrity(
      todaysFocusPresentation,
      todaysFocusPresentation
    )
    logDashboardFocusPropsIntegrity(integrityReport)

    printDashboardPipelineTrace(
      traceDashboardPipeline({
        summaries,
        habits,
        activeHabits,
        goalIndex,
        relationships,
        referenceDate,
        timezone: settings.timezone,
        capacity: capacityContext,
        precomputedPipeline: dashboardFocusPipeline,
        dashboardProps: {
          remaining: todaysFocusPresentation.remaining,
          completedToday: todaysFocusPresentation.completedToday,
          needsPlanningNextPeriod: todaysFocusPresentation.needsPlanningNextPeriod,
          progress: todaysFocusPresentation.progress,
        },
      })
    )
  }, [
    loading,
    summaries,
    habits,
    activeHabits,
    goalIndex,
    relationships,
    referenceDate,
    settings.timezone,
    capacityContext,
    navigableSummaries.length,
    todaysFocusPresentation,
    dashboardFocusPipeline,
  ])
  const goalSections = useMemo(
    () =>
      buildDashboardGoalSections({
        goalPortfolios: goalIndex?.summaries ?? [],
        todayGoalPortfolios: todayGoalIndex?.summaries ?? [],
        navigableSummaries,
        habits: activeHabits,
        referenceDate,
        timezone: settings.timezone,
        capacity: capacityContext,
      }),
    [goalIndex, todayGoalIndex, navigableSummaries, activeHabits, referenceDate, settings.timezone, capacityContext]
  )

  const unassignedHabits = useMemo(
    () =>
      buildUnassignedDashboardHabits({
        unassignedMembers: goalIndex?.unassignedMembers ?? [],
        navigableSummaries,
      }),
    [goalIndex, navigableSummaries]
  )

  return (
    <OverviewDashboard>
      <DashboardHero
        innerClassName={activeVacationEvent ? 'dashboard-hero-inner--with-indicator' : undefined}
      >
        <div className="dashboard-page-header">
          <h1 style={{ fontSize: 28, fontWeight: 'bold', margin: 0, letterSpacing: '-0.02em' }}>
            Habit<span style={{ color: 'var(--accent)' }}>Sync</span>
          </h1>
          <p style={{ ...dashboardSectionSubtitleStyle, marginTop: 6 }}>
            What should you do next?
          </p>
          {userEmail ? (
            <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--muted-foreground)' }}>
              {userEmail}
            </p>
          ) : null}
        </div>
        {activeVacationEvent ? <VacationModeHeaderIndicator event={activeVacationEvent} /> : null}
        <DashboardStatStrip>
          <DashboardStat
            label={PRESENTATION_TERMINOLOGY.currentHabitDay}
            value={habitDayLabel}
            emphasis
          />
          <DashboardStat label="Active habits" value={String(todaySummaries.length)} />
          {averageHealth !== null ? (
            <DashboardStat label="Health Score" value={String(averageHealth)} />
          ) : null}
        </DashboardStatStrip>
      </DashboardHero>

      {loading ? <PresentationLoadingState message="Loading dashboard…" /> : null}

      {!loading && summaries.length === 0 && (
        habits.length === 0 ? (
          <PresentationGuidedEmptyState
            title="Start your first habit"
            message="Create one habit, log one entry, and your dashboard updates immediately with focus and progress."
            actionLabel="Create habit"
            actionHref="#create-habit"
          />
        ) : (
          <PresentationGuidedEmptyState
            title="No activity summaries yet"
            message="Open a habit overview and log your first entry. Summaries appear here once data is available."
            actionLabel="Scroll to habits"
            actionHref="#create-habit"
          />
        )
      )}

      {activeCapacityEvent ? <CapacityEventBanner event={activeCapacityEvent} /> : null}

      {!loading &&
      !(
        navigableSummaries.length > 0 ||
        vacationOptionalNavigable.length > 0 ||
        todaysFocusPresentation.remaining.length > 0 ||
        todaysFocusPresentation.completedToday.length > 0
      ) ? (
        <div style={{ marginTop: 16, display: 'grid', gap: 12 }}>
          <DashboardTodaysContextCard
            referenceDate={referenceDate}
            timezone={settings.timezone}
            capacityContext={capacityContext}
          />
          <DashboardQuickActions
            remainingFocus={[
              ...todaysFocusPresentation.remaining,
              ...(todaysFocusPresentation.remainingOverflow ?? []),
            ]}
            summaries={summaries}
            userId={userId}
            habits={habits}
            capacityEvents={capacityEvents}
            capacityContext={capacityContext}
            onCapacityChanged={handleCapacityChanged}
            onHabitsCreated={handleHabitsCreated}
            onLogged={handleReload}
          />
        </div>
      ) : null}

      {!loading &&
        (navigableSummaries.length > 0 ||
          vacationOptionalNavigable.length > 0 ||
          todaysFocusPresentation.remaining.length > 0 ||
          todaysFocusPresentation.completedToday.length > 0) && (
        <div className="dashboard-body">
          <DashboardTodaysFocusSection
            presentation={todaysFocusPresentation}
            onLogged={handleReload}
            relationshipBadgesByHabitId={relationshipBadgesByHabitId}
            referenceDate={referenceDate}
            capacityContext={capacityContext}
            navigableSummaries={navigableSummaries}
            vacationOptionalNavigable={vacationOptionalNavigable}
            habits={activeHabits}
          />

          <DashboardTodaysContextCard
            referenceDate={referenceDate}
            timezone={settings.timezone}
            capacityContext={capacityContext}
          />

          <DashboardQuickActions
            remainingFocus={[
              ...todaysFocusPresentation.remaining,
              ...(todaysFocusPresentation.remainingOverflow ?? []),
            ]}
            summaries={summaries}
            userId={userId}
            habits={habits}
            capacityEvents={capacityEvents}
            capacityContext={capacityContext}
            onCapacityChanged={handleCapacityChanged}
            onHabitsCreated={handleHabitsCreated}
            onLogged={handleReload}
          />

          <DashboardExpectationDebugPanel
            navigableSummaries={navigableSummaries}
            habits={activeHabits}
            relationships={relationships}
            goalIndex={goalIndex}
            referenceDate={referenceDate}
            timezone={settings.timezone}
            capacity={capacityContext}
            focusPresentation={todaysFocusPresentation}
          />

          <div className="dashboard-body__goals">
            {goalSections.map((section) => (
              <DashboardGoalSection
                key={section.portfolio.goal.id}
                section={section}
                referenceDate={referenceDate}
                onLogged={handleReload}
                relationshipBadgesByHabitId={relationshipBadgesByHabitId}
                capacityContext={capacityContext}
              />
            ))}

            {unassignedHabits.length > 0 ? (
              <DashboardSection variant="default" aria-label="Other habits">
                <h2 style={dashboardSectionTitleStyle}>Other habits</h2>
                <p style={dashboardSectionSubtitleStyle}>Not assigned to a goal yet.</p>
                <div style={{ ...dashboardHabitGridStyle, marginTop: 12 }}>
                  {unassignedHabits.map(({ summary, href }) => (
                    <DashboardCompactHabitCard
                      key={summary.habitId}
                      summary={summary}
                      overviewHref={href}
                      onLogged={handleReload}
                      referenceDate={referenceDate}
                      relationshipBadges={relationshipBadgesByHabitId.get(summary.habitId) ?? []}
                      capacityContext={capacityContext}
                    />
                  ))}
                </div>
              </DashboardSection>
            ) : null}
          </div>
        </div>
      )}
    </OverviewDashboard>
  )
}
