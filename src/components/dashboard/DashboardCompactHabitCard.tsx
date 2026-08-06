'use client'

import Link from 'next/link'
import { useState } from 'react'

import { DashboardHabitLogBridge } from '@/components/dashboard/DashboardHabitLogBridge'
import { type HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import {
  DASHBOARD_LEVEL_THREE_ACTIONS,
  getDashboardArchetypeIcon,
  resolveDashboardInteractionLevel,
} from '@/lib/navigation/dashboard-interaction-policy'
import { habitSectionPath } from '@/lib/navigation/habit-routes'
import {
  dashboardActionButtonStyle,
  dashboardPrimaryActionButtonStyle,
  resolveBuildingHistoryPresentationLabel,
  resolveDashboardFocusLine,
  resolveDashboardStatusBadge,
  resolveDashboardStreakBadge,
  resolveDashboardTrustNote,
  shouldSoftenDashboardHealthScore,
} from '@/lib/presentation/dashboard-habit-card'
import { HierarchicalStreakSummary } from '@/components/presentation/HierarchicalStreakSummary'
import type { CapacityContext } from '@/lib/capacity'
import { presentHabitCapacityFocusLine, resolveHabitCapacityState } from '@/lib/capacity'
import { resolveDashboardTodayCompletionPresentation } from '@/lib/presentation/dashboard-today-completion'
import { dashboardBadgeStyles, dashboardSectionStyles } from '@/lib/presentation/dashboard-ui'
import {
  formatSharedStreakContributionSection,
  resolveAlternativeFulfillmentDashboardLine,
  resolveSharedStreakContribution,
} from '@/lib/presentation/alternative-fulfillment-dashboard'
import type { DashboardRelationshipBadge } from '@/lib/habits/habit-relationship-presentation'
import { PRESENTATION_TERMINOLOGY } from '@/lib/presentation/terminology'

export function DashboardCompactHabitCard({
  summary,
  overviewHref,
  onLogged,
  emphasized = false,
  relationshipBadges = [],
  referenceDate,
  capacityContext,
}: {
  summary: HabitPlatformSummary
  overviewHref: string
  onLogged?: () => void
  emphasized?: boolean
  relationshipBadges?: readonly DashboardRelationshipBadge[]
  referenceDate?: string
  capacityContext?: CapacityContext
}) {
  const [expanded, setExpanded] = useState(false)
  const interactionLevel = resolveDashboardInteractionLevel(summary.archetypeId)
  const icon = getDashboardArchetypeIcon(summary.archetypeId)
  const shared = summary.sharedPresentation
  const scoreColor = shared.healthScoreColor
  const focusLine =
    capacityContext
      ? presentHabitCapacityFocusLine(
          resolveHabitCapacityState(summary.habitId, capacityContext)
        ) ?? resolveDashboardFocusLine(summary)
      : resolveDashboardFocusLine(summary)
  const trustNote = resolveDashboardTrustNote(summary)
  const statusBadge = resolveDashboardStatusBadge(summary)
  const buildingHistoryLabel = resolveBuildingHistoryPresentationLabel(summary)
  const streakBadge = resolveDashboardStreakBadge(summary)
  const softenHealth = shouldSoftenDashboardHealthScore(summary)
  const completion = referenceDate
    ? resolveDashboardTodayCompletionPresentation(summary, referenceDate)
    : null
  const alternativeFulfillmentLine = resolveAlternativeFulfillmentDashboardLine(summary)
  const streakContribution = resolveSharedStreakContribution(summary)
  const contributionSection = streakContribution
    ? formatSharedStreakContributionSection(streakContribution)
    : null

  const handleLogged = () => {
    onLogged?.()
    setExpanded(false)
  }

  const primaryButtonStyle = completion?.primaryActionDisabled
    ? {
        ...dashboardActionButtonStyle,
        opacity: 0.72,
        cursor: 'not-allowed',
      }
    : expanded
      ? dashboardActionButtonStyle
      : dashboardPrimaryActionButtonStyle

  const cardStyle = {
    ...dashboardSectionStyles.card,
    padding: emphasized ? '14px 16px' : dashboardSectionStyles.card.padding,
    border: emphasized
      ? '1px solid color-mix(in srgb, var(--accent) 20%, var(--border))'
      : dashboardSectionStyles.card.border,
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 8,
    minWidth: 0,
  }

  return (
    <article className="dashboard-habit-card dashboard-habit-card--compact" style={cardStyle}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: 10,
        }}
      >
        <div style={{ minWidth: 0, flex: 1 }}>
          <Link
            href={overviewHref}
            style={{
              fontWeight: 700,
              fontSize: emphasized ? 16 : 15,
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
          <div className="dashboard-habit-card__badges">
            {completion?.completionBadgeLabel ? (
              <span style={dashboardBadgeStyles.completed}>
                ✓ {completion.completionBadgeLabel}
              </span>
            ) : null}
            {statusBadge === 'building_history' ? (
              <span style={dashboardBadgeStyles.accent}>{buildingHistoryLabel}</span>
            ) : null}
            {shared.sharedStreak ? (
              <span
                style={{ ...dashboardBadgeStyles.muted, display: 'block' }}
                title={`${PRESENTATION_TERMINOLOGY.sharedStreak} length (expectation periods)`}
              >
                <HierarchicalStreakSummary
                  presentation={shared.sharedStreak}
                  qualifier={shared.sharedStreakLabel ?? undefined}
                  compact
                />
              </span>
            ) : (
              <span
                style={{ ...dashboardBadgeStyles.muted, display: 'block' }}
                title={
                  streakBadge.kind === 'consistency'
                    ? 'Consecutive fulfilled expectation windows'
                    : 'Consecutive active days'
                }
              >
                <HierarchicalStreakSummary presentation={shared.streak} compact />
              </span>
            )}
            {relationshipBadges.map((badge) => (
              <span key={`${badge.kind}:${badge.label}`} style={dashboardBadgeStyles.muted}>
                {badge.label}
              </span>
            ))}
          </div>
        </div>
        <div
          style={{
            flexShrink: 0,
            textAlign: 'right',
            minWidth: 52,
          }}
          aria-label={
            softenHealth
              ? `${PRESENTATION_TERMINOLOGY.healthScore} unavailable`
              : `${PRESENTATION_TERMINOLOGY.healthScore} ${shared.healthScore}`
          }
        >
          <div
            style={{
              fontSize: 10,
              fontWeight: 600,
              letterSpacing: '0.02em',
              color: 'var(--muted-foreground)',
              textTransform: 'uppercase',
            }}
          >
            {PRESENTATION_TERMINOLOGY.healthScore}
          </div>
          <div
            style={{
              fontSize: softenHealth ? 15 : 18,
              fontWeight: 700,
              color: softenHealth ? 'var(--muted-foreground)' : scoreColor,
              lineHeight: 1.1,
            }}
          >
            {softenHealth ? '—' : shared.healthScore}
          </div>
        </div>
      </div>

      <div style={{ fontSize: 13, lineHeight: 1.4, color: 'var(--muted-foreground)' }}>
        <span style={{ fontWeight: 600, color: 'var(--foreground)' }}>
          {PRESENTATION_TERMINOLOGY.form}: {shared.formLabel}
        </span>
        {focusLine ? (
          <>
            {' · '}
            <span style={{ color: 'var(--foreground)' }}>{focusLine}</span>
          </>
        ) : null}
      </div>

      {alternativeFulfillmentLine ? (
        <div
          style={{
            fontSize: 12,
            lineHeight: 1.4,
            fontWeight: alternativeFulfillmentLine.startsWith('Completed') ? 600 : 400,
            color: alternativeFulfillmentLine.startsWith('Completed')
              ? 'var(--foreground)'
              : 'var(--muted-foreground)',
          }}
        >
          {alternativeFulfillmentLine}
        </div>
      ) : null}

      {contributionSection ? (
        <div
          style={{
            fontSize: 12,
            lineHeight: 1.45,
            color: 'var(--muted-foreground)',
          }}
          aria-label={`${contributionSection.title} (activity counts, not streak length)`}
        >
          <div style={{ fontWeight: 600, color: 'var(--foreground)', marginBottom: 2 }}>
            {contributionSection.title}
          </div>
          {contributionSection.lines.map((line) => (
            <div key={line} style={{ fontVariantNumeric: 'tabular-nums' }}>
              {line}
            </div>
          ))}
        </div>
      ) : null}

      {trustNote ? (
        <p style={{ margin: 0, fontSize: 12, lineHeight: 1.35, color: 'var(--muted-foreground)' }}>
          {trustNote}
        </p>
      ) : null}

      <div style={{ marginTop: 'auto' }}>
        {interactionLevel === 3 ? (
          <div style={{ display: 'grid', gap: 8 }}>
            {completion?.primaryActionDisabled ? (
              <button type="button" disabled style={primaryButtonStyle}>
                {completion.primaryActionLabel}
              </button>
            ) : (
              <>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <Link
                    href={habitSectionPath(summary.habitId, 'import')}
                    style={dashboardPrimaryActionButtonStyle}
                  >
                    {completion?.primaryActionLabel ?? DASHBOARD_LEVEL_THREE_ACTIONS.importSession}
                  </Link>
                  <Link
                    href={habitSectionPath(summary.habitId, 'settings')}
                    style={dashboardActionButtonStyle}
                  >
                    {completion?.secondaryActionLabel ?? DASHBOARD_LEVEL_THREE_ACTIONS.manualSession}
                  </Link>
                </div>
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-label={`${expanded ? 'Hide' : PRESENTATION_TERMINOLOGY.notToday} for ${summary.habitName}`}
                  onClick={() => setExpanded((open) => !open)}
                  style={dashboardActionButtonStyle}
                >
                  {expanded ? 'Hide' : PRESENTATION_TERMINOLOGY.notToday}
                </button>
              </>
            )}
          </div>
        ) : (
          <button
            type="button"
            aria-expanded={expanded}
            aria-label={`${expanded ? 'Hide' : completion?.primaryActionLabel ?? 'Log'} for ${summary.habitName}`}
            disabled={completion?.primaryActionDisabled ?? false}
            onClick={() => {
              if (completion?.primaryActionDisabled) {
                return
              }
              setExpanded((open) => !open)
            }}
            style={primaryButtonStyle}
          >
            {expanded ? 'Hide' : completion?.primaryActionLabel ?? 'Log'}
          </button>
        )}
      </div>

      {expanded && !(completion?.primaryActionDisabled ?? false) ? (
        <DashboardHabitLogBridge
          habitId={summary.habitId}
          archetypeId={summary.archetypeId}
          onLogged={handleLogged}
        />
      ) : null}
    </article>
  )
}
