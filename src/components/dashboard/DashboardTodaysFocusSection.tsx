'use client'

import Link from 'next/link'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

import { DashboardCompactHabitCard } from '@/components/dashboard/DashboardCompactHabitCard'
import { DashboardSection } from '@/components/dashboard/DashboardSection'
import type { CapacityContext } from '@/lib/capacity'
import type {
  FocusPlanningRecommendation,
  FocusRecommendation,
  TodaysFocusPresentation,
} from '@/lib/focus'
import {
  buildDashboardTodaysFocusRenderModel,
  type DashboardTodaysFocusRenderModel,
} from '@/lib/presentation/dashboard-todays-focus-render'
import {
  dashboardBadgeStyles,
  dashboardEyebrowStyle,
  dashboardHabitGridStyle,
  dashboardSectionSubtitleStyle,
  dashboardSectionTitleStyle,
} from '@/lib/presentation/dashboard-ui'
import {
  formatAlternativeFulfillmentCompletedViaLabel,
  formatAlternativeFulfillmentContributorsLabel,
} from '@/lib/presentation/alternative-fulfillment-dashboard'
import type { DashboardRelationshipBadge } from '@/lib/habits/habit-relationship-presentation'
import {
  filterRemainingFocusQueueByPartitionIds,
  presentAlreadySatisfiedFocusPartition,
} from '@/lib/presentation/already-satisfied-focus'
import {
  hasDashboardLoggedToday,
  type DashboardNavigableSummary,
} from '@/lib/presentation/dashboard-portfolio-groups'
import { REMAINING_FOCUS_PREVIEW_LIMIT } from '@/lib/presentation/remaining-focus-preview'
import {
  buildRemainingFocusQueue,
  presentRemainingFocusPage,
  resolveRemainingFocusPageAfterChange,
} from '@/lib/presentation/remaining-focus-pages'
import {
  formatCompletedTodayExpandLabel,
  presentCompletedTodayVisibleCount,
  resolveCompletedTodayGridModifier,
  shouldOfferCompletedTodayShowMore,
} from '@/lib/presentation/completed-today-layout'
import {
  buildFocusProgressSegmentSequence,
  countCompletedViaSharedFocusCards,
  formatFocusProgressSegmentsLabel,
  formatFocusProgressSegmentsSummary,
  presentFocusProgressSegments,
} from '@/lib/presentation/focus-progress-segments'
import { PRESENTATION_TERMINOLOGY } from '@/lib/presentation/terminology'
import { formatTodaysFocusHeaderDate } from '@/lib/presentation/todays-context'
import { getDashboardArchetypeIcon } from '@/lib/navigation/dashboard-interaction-policy'

function FocusRecommendationCard({
  recommendation,
  onLogged,
  relationshipBadgesByHabitId,
  referenceDate,
  capacityContext,
  emphasized = true,
}: {
  recommendation: FocusRecommendation
  onLogged?: (habitId: string) => void
  relationshipBadgesByHabitId?: ReadonlyMap<string, readonly DashboardRelationshipBadge[]>
  referenceDate: string
  capacityContext?: CapacityContext
  emphasized?: boolean
}) {
  const { summary, href } = recommendation.navigable
  const afContributors =
    recommendation.alternativeFulfillment?.contributors.map((contributor) => ({
      habitName: contributor.habitName,
      individualProgress: contributor.count,
    })) ?? []
  const completedViaLine =
    !emphasized &&
    summary.alternativeFulfillment?.satisfied &&
    !hasDashboardLoggedToday(summary, referenceDate)
      ? formatAlternativeFulfillmentCompletedViaLabel(afContributors)
      : null
  const contributorDetail =
    !emphasized &&
    !completedViaLine &&
    recommendation.alternativeFulfillment &&
    recommendation.alternativeFulfillment.contributors.some((contributor) => contributor.count > 0)
      ? formatAlternativeFulfillmentContributorsLabel(afContributors, 'sessions')
      : null

  const showRecommendationLine =
    emphasized || recommendation.recommendation.startsWith('Optional')

  return (
    <div style={{ display: 'grid', gap: emphasized ? 6 : 4 }}>
      <DashboardCompactHabitCard
        summary={summary}
        overviewHref={href}
        onLogged={() => onLogged?.(recommendation.habitId)}
        emphasized={emphasized}
        referenceDate={referenceDate}
        relationshipBadges={relationshipBadgesByHabitId?.get(summary.habitId) ?? []}
        capacityContext={capacityContext}
      />
      {showRecommendationLine ? (
        <p style={{ margin: 0, fontSize: 12, color: 'var(--muted-foreground)', lineHeight: 1.4 }}>
          {recommendation.recommendation}
        </p>
      ) : null}
      {completedViaLine ? (
        <p
          style={{
            margin: 0,
            fontSize: 12,
            fontWeight: 600,
            color: 'var(--foreground)',
            lineHeight: 1.4,
          }}
        >
          {completedViaLine}
        </p>
      ) : null}
      {!emphasized && contributorDetail ? (
        <p style={{ margin: 0, fontSize: 12, color: 'var(--muted-foreground)', lineHeight: 1.4 }}>
          {contributorDetail}
        </p>
      ) : null}
    </div>
  )
}

function FocusProgressIndicator({
  progress,
  remainingCount,
  completedViaSharedCount = 0,
}: {
  progress: TodaysFocusPresentation['progress']
  remainingCount: number
  completedViaSharedCount?: number
}) {
  const segments = presentFocusProgressSegments({
    progress,
    remainingCount,
    completedViaSharedCount,
  })
  const sequence = buildFocusProgressSegmentSequence(segments)
  const percent =
    progress.total === 0 ? 0 : Math.round((progress.completed / progress.total) * 100)
  const detailLabel = formatFocusProgressSegmentsLabel(segments)
  const summaryLabel = formatFocusProgressSegmentsSummary(segments)

  return (
    <div
      className="dashboard-focus-progress"
      role="group"
      aria-label={`Focus progress ${progress.completed} of ${progress.total}, ${percent} percent. ${detailLabel}.`}
    >
      <div style={dashboardEyebrowStyle}>Focus progress</div>
      <div className="dashboard-focus-progress__headline">
        <span className="dashboard-focus-progress__ratio">
          {progress.completed}/{progress.total}
        </span>
        <span className="dashboard-focus-progress__percent">{percent}%</span>
      </div>
      <div className="dashboard-focus-progress__track" aria-hidden>
        {sequence.length > 0 ? (
          sequence.map((kind, index) => (
            <div
              key={`${kind}-${index}`}
              className={`dashboard-focus-progress__segment dashboard-focus-progress__segment--${kind}`}
            />
          ))
        ) : (
          <div className="dashboard-focus-progress__segment dashboard-focus-progress__segment--remaining" />
        )}
      </div>
      <div className="dashboard-focus-progress__summary">{summaryLabel}</div>
    </div>
  )
}

function FocusPlanningCard({ recommendation }: { recommendation: FocusPlanningRecommendation }) {
  const { summary, href } = recommendation.navigable
  const icon = getDashboardArchetypeIcon(summary.archetypeId)

  return (
    <article className="dashboard-habit-card dashboard-habit-card--planning">
      <div style={{ display: 'grid', gap: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
          <div style={{ minWidth: 0 }}>
            <Link
              href={href}
              style={{
                fontWeight: 700,
                fontSize: 15,
                lineHeight: 1.25,
                color: 'var(--foreground)',
                textDecoration: 'none',
              }}
            >
              <span aria-hidden style={{ marginRight: 6 }}>
                {icon}
              </span>
              {summary.habitName}
            </Link>
            <div className="dashboard-habit-card__badges" style={{ marginTop: 6 }}>
              <span style={dashboardBadgeStyles.muted}>{recommendation.periodLabel}</span>
            </div>
          </div>
        </div>
        <p style={{ margin: 0, fontSize: 13, lineHeight: 1.45, color: 'var(--foreground)', fontWeight: 600 }}>
          {recommendation.headline}
        </p>
        <p style={{ margin: 0, fontSize: 12, lineHeight: 1.45, color: 'var(--muted-foreground)' }}>
          {recommendation.guidance}
        </p>
      </div>
    </article>
  )
}

function RemainingFocusPageControls({
  pageIndex,
  pageCount,
  pageLabel,
  canGoPrevious,
  canGoNext,
  onPrevious,
  onNext,
}: {
  pageIndex: number
  pageCount: number
  pageLabel: string | null
  canGoPrevious: boolean
  canGoNext: boolean
  onPrevious: () => void
  onNext: () => void
}) {
  if (pageCount <= 1) {
    return null
  }

  return (
    <div className="dashboard-focus-page-nav" role="navigation" aria-label="Remaining Focus pages">
      <button
        type="button"
        className="dashboard-focus-page-nav__button"
        onClick={onPrevious}
        disabled={!canGoPrevious}
        aria-label="Previous Remaining Focus habits"
      >
        ‹
      </button>
      <span className="dashboard-focus-page-nav__label" aria-live="polite">
        {pageLabel ?? `${pageIndex + 1} / ${pageCount}`}
      </span>
      <button
        type="button"
        className="dashboard-focus-page-nav__button"
        onClick={onNext}
        disabled={!canGoNext}
        aria-label="Next Remaining Focus habits"
      >
        ›
      </button>
    </div>
  )
}

export type DashboardTodaysFocusSectionProps = {
  presentation: TodaysFocusPresentation
  onLogged?: () => void
  relationshipBadgesByHabitId?: ReadonlyMap<string, readonly DashboardRelationshipBadge[]>
  referenceDate: string
  capacityContext?: CapacityContext
  /**
   * Alpha prototype: portfolio summaries so AF siblings can appear in
   * Already Satisfied without changing Focus evaluation.
   */
  navigableSummaries?: readonly DashboardNavigableSummary[]
  /**
   * Vacation Optional habits (capacity-paused) — same Optional section.
   */
  vacationOptionalNavigable?: readonly DashboardNavigableSummary[]
  /**
   * Active habit rows — configured expectations for Optional / Habit Day RE partition.
   */
  habits?: readonly { id: string; name: string; archetype_config?: unknown }[]
}

/** Pure render model for tests — no presentation-layer filtering. */
export function selectDashboardTodaysFocusRenderModel(
  props: DashboardTodaysFocusSectionProps,
  habitConfigById: ReadonlyMap<string, unknown> = new Map()
): DashboardTodaysFocusRenderModel {
  return buildDashboardTodaysFocusRenderModel(
    props.presentation,
    props.referenceDate,
    habitConfigById
  )
}

/**
 * Renders Focus Engine output with presentation-only Optional partition.
 * Does not recompute Focus membership — applies `remainingIds` from
 * `presentAlreadySatisfiedFocusPartition` so Remaining and Optional are exclusive.
 * Remaining Focus paging and Completed Today expansion are presentation-only.
 */
export function DashboardTodaysFocusSection({
  presentation,
  onLogged,
  relationshipBadgesByHabitId,
  referenceDate,
  capacityContext,
  navigableSummaries = [],
  vacationOptionalNavigable = [],
  habits = [],
}: DashboardTodaysFocusSectionProps) {
  const { remaining, needsPlanningNextPeriod, progress } = presentation
  const remainingOverflow = presentation.remainingOverflow ?? []
  const planningItems = needsPlanningNextPeriod

  const focusPartition = useMemo(
    () =>
      presentAlreadySatisfiedFocusPartition({
        presentation,
        navigableSummaries,
        referenceDate,
        vacationOptionalNavigable,
        habits,
      }),
    [presentation, navigableSummaries, referenceDate, vacationOptionalNavigable, habits]
  )
  const completedToday = focusPartition.completedToday
  const alreadySatisfied = focusPartition.alreadySatisfied

  const remainingQueue = useMemo(
    () =>
      filterRemainingFocusQueueByPartitionIds(
        buildRemainingFocusQueue(remaining, remainingOverflow),
        focusPartition.remainingIds
      ),
    [remaining, remainingOverflow, focusPartition.remainingIds]
  )
  const remainingTotalCount = remainingQueue.length
  const remainingIdsKey = remainingQueue.map((item) => item.habitId).join(',')

  const [remainingPageIndex, setRemainingPageIndex] = useState(0)
  const [completedExpanded, setCompletedExpanded] = useState(false)
  const previousRemainingIdsRef = useRef<string[]>([])
  const pendingLoggedHabitIdRef = useRef<string | null>(null)

  const remainingPage = presentRemainingFocusPage({
    queue: remainingQueue,
    pageIndex: remainingPageIndex,
    pageSize: REMAINING_FOCUS_PREVIEW_LIMIT,
  })

  // Keep state aligned with a non-empty page before paint (no empty-page flash).
  useLayoutEffect(() => {
    if (remainingPage.pageIndex !== remainingPageIndex) {
      setRemainingPageIndex(remainingPage.pageIndex)
    }
  }, [remainingPage.pageIndex, remainingPageIndex])

  useEffect(() => {
    const nextIds = remainingIdsKey.length > 0 ? remainingIdsKey.split(',') : []
    const loggedHabitId = pendingLoggedHabitIdRef.current
    pendingLoggedHabitIdRef.current = null

    setRemainingPageIndex((current) =>
      resolveRemainingFocusPageAfterChange({
        previousIds: previousRemainingIdsRef.current,
        nextIds,
        previousPageIndex: current,
        pageSize: REMAINING_FOCUS_PREVIEW_LIMIT,
        loggedHabitId,
      })
    )
    previousRemainingIdsRef.current = nextIds
  }, [remainingIdsKey, remainingTotalCount, progress.completed, progress.total])

  const completedVisibleCount = presentCompletedTodayVisibleCount({
    totalCount: completedToday.length,
    expanded: completedExpanded,
  })
  const visibleCompleted = completedToday.slice(0, completedVisibleCount)
  const completedGridModifier = resolveCompletedTodayGridModifier(visibleCompleted.length)
  const showCompletedMore = shouldOfferCompletedTodayShowMore(completedToday.length)

  const handleRemainingLogged = (habitId: string) => {
    pendingLoggedHabitIdRef.current = habitId
    onLogged?.()
  }

  if (
    completedToday.length === 0 &&
    alreadySatisfied.length === 0 &&
    remainingTotalCount === 0 &&
    planningItems.length === 0
  ) {
    return null
  }

  return (
    <DashboardSection variant="focus" aria-label={PRESENTATION_TERMINOLOGY.todaysFocus}>
      <div className="dashboard-section-header">
        <div style={{ minWidth: 0, flex: '1 1 220px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <h2 style={dashboardSectionTitleStyle}>{PRESENTATION_TERMINOLOGY.todaysFocus}</h2>
            <time
              dateTime={referenceDate}
              style={{
                margin: 0,
                fontSize: 13,
                fontWeight: 500,
                color: 'var(--muted-foreground)',
                whiteSpace: 'nowrap',
              }}
            >
              {formatTodaysFocusHeaderDate(referenceDate)}
            </time>
          </div>
          <p style={dashboardSectionSubtitleStyle}>
            Meaningful work still open for your current habit day.
          </p>
        </div>
        <FocusProgressIndicator
          progress={progress}
          remainingCount={remainingTotalCount}
          completedViaSharedCount={countCompletedViaSharedFocusCards(
            presentation.completedToday,
            referenceDate
          )}
        />
      </div>

      {remainingTotalCount > 0 ? (
        <div
          style={{
            marginBottom:
              alreadySatisfied.length > 0 ||
              completedToday.length > 0 ||
              planningItems.length > 0
                ? 14
                : 0,
          }}
        >
          <div className="dashboard-focus-section-heading">
            <div style={{ ...dashboardEyebrowStyle, marginBottom: 0 }}>
              {PRESENTATION_TERMINOLOGY.remainingFocus}
            </div>
            <RemainingFocusPageControls
              pageIndex={remainingPage.pageIndex}
              pageCount={remainingPage.pageCount}
              pageLabel={remainingPage.pageLabel}
              canGoPrevious={remainingPage.canGoPrevious}
              canGoNext={remainingPage.canGoNext}
              onPrevious={() =>
                setRemainingPageIndex((page) =>
                  presentRemainingFocusPage({
                    queue: remainingQueue,
                    pageIndex: page - 1,
                  }).pageIndex
                )
              }
              onNext={() =>
                setRemainingPageIndex((page) =>
                  presentRemainingFocusPage({
                    queue: remainingQueue,
                    pageIndex: page + 1,
                  }).pageIndex
                )
              }
            />
          </div>
          <div style={dashboardHabitGridStyle} data-focus-section="remaining">
            {remainingPage.visible.map((recommendation) => (
              <FocusRecommendationCard
                key={recommendation.habitId}
                recommendation={recommendation}
                onLogged={handleRemainingLogged}
                relationshipBadgesByHabitId={relationshipBadgesByHabitId}
                referenceDate={referenceDate}
                capacityContext={capacityContext}
              />
            ))}
          </div>
        </div>
      ) : null}

      {alreadySatisfied.length > 0 ? (
        <div
          className="dashboard-focus-optional"
          style={{
            marginBottom: completedToday.length > 0 || planningItems.length > 0 ? 14 : 0,
          }}
          data-focus-section="already_satisfied"
        >
          <div style={{ ...dashboardEyebrowStyle, marginBottom: 4 }}>
            Optional
          </div>
          <p className="dashboard-focus-optional__hint">
            Things you may choose to do today.
          </p>
          <div style={dashboardHabitGridStyle}>
            {alreadySatisfied.map((recommendation) => (
              <FocusRecommendationCard
                key={recommendation.habitId}
                recommendation={recommendation}
                onLogged={onLogged ? () => onLogged() : undefined}
                relationshipBadgesByHabitId={relationshipBadgesByHabitId}
                referenceDate={referenceDate}
                capacityContext={capacityContext}
                emphasized={false}
              />
            ))}
          </div>
        </div>
      ) : null}

      {planningItems.length > 0 ? (
        <div style={{ marginBottom: completedToday.length > 0 ? 14 : 0 }}>
          <div style={dashboardEyebrowStyle}>
            {presentation.needsPlanningSectionLabel ?? PRESENTATION_TERMINOLOGY.needsPlanningNextPeriod}
          </div>
          <div style={dashboardHabitGridStyle} data-focus-section="needs_planning">
            {planningItems.map((recommendation) => (
              <FocusPlanningCard key={recommendation.habitId} recommendation={recommendation} />
            ))}
          </div>
        </div>
      ) : null}

      {completedToday.length > 0 ? (
        <div>
          <div style={dashboardEyebrowStyle}>{PRESENTATION_TERMINOLOGY.completedToday}</div>
          <div
            className={`dashboard-habit-grid dashboard-habit-grid--completed dashboard-habit-grid--completed-${completedGridModifier}`}
            style={{ display: 'grid', gap: 10 }}
            data-focus-section="completed_today"
          >
            {visibleCompleted.map((recommendation) => (
              <FocusRecommendationCard
                key={recommendation.habitId}
                recommendation={recommendation}
                onLogged={onLogged ? () => onLogged() : undefined}
                relationshipBadgesByHabitId={relationshipBadgesByHabitId}
                referenceDate={referenceDate}
                capacityContext={capacityContext}
                emphasized={false}
              />
            ))}
          </div>
          {showCompletedMore ? (
            <div style={{ marginTop: 10 }}>
              <button
                type="button"
                className="dashboard-focus-expand-button"
                onClick={() => setCompletedExpanded((open) => !open)}
              >
                {formatCompletedTodayExpandLabel({
                  expanded: completedExpanded,
                  totalCount: completedToday.length,
                  visibleCount: completedVisibleCount,
                })}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </DashboardSection>
  )
}
