'use client'

import Link from 'next/link'
import { useState } from 'react'

import { ActivitySummaryMetricsSection } from '@/components/dashboard/ActivitySummaryMetricsSection'
import { DashboardHabitLogBridge } from '@/components/dashboard/DashboardHabitLogBridge'
import { type HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import { getArchetypePresentation } from '@/lib/presentation/archetype-presentation'
import { PRESENTATION_TERMINOLOGY } from '@/lib/presentation/terminology'
import {
  dashboardActionButtonStyle,
  dashboardPrimaryActionButtonStyle,
  habitHasDashboardActivity,
  prepareDashboardActivitySummary,
  resolveDashboardCoachingPreview,
  resolveDashboardFocusLine,
  resolveDashboardStatusBadge,
  resolveDashboardTrustNote,
  shouldSoftenDashboardHealthScore,
} from '@/lib/presentation/dashboard-habit-card'
import { DASHBOARD_BUILDING_HISTORY_LABEL } from '@/lib/alpha/historical-habit-migration'
import {
  DASHBOARD_LEVEL_THREE_ACTIONS,
  getDashboardArchetypeIcon,
  getDashboardLogActionLabel,
  resolveDashboardInteractionLevel,
} from '@/lib/navigation/dashboard-interaction-policy'
import { habitSectionPath } from '@/lib/navigation/habit-routes'

const FORM_TREND_ARROW: Record<string, string> = {
  // Current Form v2
  Peak: '↑',
  Strong: '↑',
  Expected: '→',
  'Off Pace': '↓',
  Underperforming: '↓',
  // Legacy Performance labels (pre-v2)
  Recovering: '↑',
  'Near Peak': '↑',
  'Above Baseline': '↑',
  Steady: '→',
  Stable: '→',
  'Below Baseline': '↓',
  // Lifestyle
  Accelerating: '↑',
  'Building Momentum': '↑',
  Building: '↑',
  'On Track': '→',
  Stalled: '↓',
  Declining: '↓',
}

const sectionLabelStyle = {
  color: 'var(--muted-foreground)',
  fontSize: 10,
  fontWeight: 600,
  letterSpacing: '0.04em',
  textTransform: 'uppercase' as const,
}

function truncatePreview(text: string, maxLength = 140): string {
  const trimmed = text.trim()
  if (trimmed.length <= maxLength) {
    return trimmed
  }
  return `${trimmed.slice(0, maxLength).trimEnd()}…`
}

function formTrendArrow(label: string): string {
  return FORM_TREND_ARROW[label] ?? ''
}

function findMetric(summary: HabitPlatformSummary, label: string) {
  return summary.activitySummary.metrics.find((metric) => metric.label === label)
}

function WaterProgressSummary({ summary }: { summary: HabitPlatformSummary }) {
  const progress = findMetric(summary, 'Goal progress')
  const today = findMetric(summary, 'Today')
  const goalOz = today?.sublabel?.replace(/^Goal\s+/i, '') ?? ''
  const percent = progress?.value ?? '0%'
  const ratio = progress?.sublabel ?? ''
  const todayOz = parseInt(today?.value ?? '0', 10)
  const goalValue = parseInt(goalOz, 10)
  const remaining =
    Number.isFinite(todayOz) && Number.isFinite(goalValue)
      ? Math.max(0, goalValue - todayOz)
      : null
  const hasLoggedToday = todayOz > 0

  if (!hasLoggedToday && !habitHasDashboardActivity(summary)) {
    return (
      <p style={{ margin: '14px 0 0', fontSize: 14, color: 'var(--muted-foreground)', lineHeight: 1.45 }}>
        Log water to start tracking today.
      </p>
    )
  }

  return (
    <div style={{ marginTop: 14, lineHeight: 1.45 }}>
      <div style={sectionLabelStyle}>Today&apos;s progress</div>
      <div style={{ fontWeight: 700, fontSize: 18, marginTop: 4 }}>
        {ratio || `${today?.value ?? '0'} ${goalOz}`}
      </div>
      <div style={{ color: 'var(--muted-foreground)', fontSize: 14, marginTop: 2 }}>{percent}</div>
      {remaining !== null && remaining > 0 && (
        <div style={{ color: 'var(--muted-foreground)', fontSize: 13, marginTop: 2 }}>
          {remaining} oz remaining
        </div>
      )}
    </div>
  )
}

function LearningMomentumSummary({ summary }: { summary: HabitPlatformSummary }) {
  const shared = summary.sharedPresentation
  const streakLabel = shared.streak.compactLabel
  const hasStreak = shared.streak.primaryIcon === '🔥'
  const weekMetric = findMetric(summary, 'This week')
  const lessonsThisWeek = Number.parseInt(weekMetric?.value ?? '0', 10)
  const stateLabel = shared.formLabel
  const arrow = formTrendArrow(stateLabel)
  const hasActivity = habitHasDashboardActivity(summary)

  if (!hasActivity) {
    return (
      <p style={{ margin: '14px 0 0', fontSize: 14, color: 'var(--muted-foreground)', lineHeight: 1.45 }}>
        Ready for your first study block.
      </p>
    )
  }

  return (
    <div style={{ marginTop: 14, lineHeight: 1.45 }}>
      <div style={sectionLabelStyle}>Study Form</div>
      <div style={{ fontWeight: 700, fontSize: 16, marginTop: 4 }}>
        {stateLabel}
        {arrow ? <span style={{ color: 'var(--accent)', marginLeft: 4 }}>{arrow}</span> : null}
      </div>
      <div style={{ color: 'var(--muted-foreground)', fontSize: 13, marginTop: 4 }}>
        {lessonsThisWeek} {lessonsThisWeek === 1 ? 'lesson' : 'lessons'} this week
        {hasStreak ? ` · ${streakLabel} streak` : ''}
      </div>
    </div>
  )
}

function LevelThreeActions({ habitId }: { habitId: string }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
      <Link
        href={habitSectionPath(habitId, 'import')}
        style={dashboardPrimaryActionButtonStyle}
      >
        {DASHBOARD_LEVEL_THREE_ACTIONS.importSession}
      </Link>
      <Link href={habitSectionPath(habitId, 'settings')} style={dashboardActionButtonStyle}>
        {DASHBOARD_LEVEL_THREE_ACTIONS.manualSession}
      </Link>
    </div>
  )
}

export function DashboardHabitCard({
  summary,
  overviewHref,
  onLogged,
}: {
  summary: HabitPlatformSummary
  overviewHref: string
  onLogged?: () => void
}) {
  const [expanded, setExpanded] = useState(false)
  const interactionLevel = resolveDashboardInteractionLevel(summary.archetypeId)
  const icon = getDashboardArchetypeIcon(summary.archetypeId)
  const shared = summary.sharedPresentation
  const scoreColor = shared.healthScoreColor
  const trendArrow = formTrendArrow(shared.formLabel)
  const coachingPreview = resolveDashboardCoachingPreview(summary)
  const preview = coachingPreview ? truncatePreview(coachingPreview) : null
  const logActionLabel = getDashboardLogActionLabel(interactionLevel, summary.archetypeId)
  const copy = getArchetypePresentation(summary.archetypeId)
  const focusLine = resolveDashboardFocusLine(summary)
  const trustNote = resolveDashboardTrustNote(summary)
  const statusBadge = resolveDashboardStatusBadge(summary)
  const softenHealth = shouldSoftenDashboardHealthScore(summary)
  const dashboardActivitySummary = prepareDashboardActivitySummary(
    summary.activitySummary,
    summary
  )

  const handleLogged = () => {
    onLogged?.()
    setExpanded(false)
  }

  return (
    <article
      className="dashboard-habit-card"
      style={{
        padding: '16px 18px',
        border: '1px solid var(--border)',
        borderRadius: 12,
        background: 'var(--surface-muted)',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: 12,
        }}
      >
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 18, lineHeight: 1.25, letterSpacing: '-0.01em' }}>
            <span aria-hidden style={{ marginRight: 6 }}>
              {icon}
            </span>
            {summary.habitName}
            {statusBadge === 'building_history' ? (
              <span
                style={{
                  marginLeft: 8,
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                  color: 'var(--accent)',
                  verticalAlign: 'middle',
                }}
              >
                {DASHBOARD_BUILDING_HISTORY_LABEL}
              </span>
            ) : null}
          </div>
        </div>
        <div style={{ flexShrink: 0, textAlign: 'right' }}>
          <div style={{ ...sectionLabelStyle, fontSize: 9 }}>
            {PRESENTATION_TERMINOLOGY.healthScore}
          </div>
          <div
            style={{
              fontSize: softenHealth ? 16 : 22,
              fontWeight: 700,
              color: softenHealth ? 'var(--muted-foreground)' : scoreColor,
              lineHeight: 1.1,
              marginTop: 2,
            }}
          >
            {softenHealth ? '—' : shared.healthScore}
          </div>
        </div>
      </div>

      {trustNote ? (
        <p
          style={{
            margin: '10px 0 0',
            fontSize: 12,
            lineHeight: 1.4,
            color: 'var(--muted-foreground)',
          }}
        >
          {trustNote}
        </p>
      ) : null}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: '12px 16px',
          marginTop: 16,
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div style={sectionLabelStyle}>{copy.dashboardFormLabel}</div>
          <div style={{ fontWeight: 600, fontSize: 15, marginTop: 4, lineHeight: 1.3 }}>
            {shared.formLabel}
            {trendArrow ? (
              <span style={{ color: 'var(--accent)', marginLeft: 4, fontWeight: 700 }}>{trendArrow}</span>
            ) : null}
          </div>
        </div>
        {focusLine ? (
          <div style={{ minWidth: 0 }}>
            <div style={sectionLabelStyle}>{copy.dashboardFocusLabel}</div>
            <div
              style={{
                fontWeight: 400,
                fontSize: 14,
                marginTop: 4,
                lineHeight: 1.4,
                color: 'var(--foreground)',
              }}
            >
              {focusLine}
            </div>
          </div>
        ) : (
          <div aria-hidden style={{ minWidth: 0 }} />
        )}
        {dashboardActivitySummary ? (
          <ActivitySummaryMetricsSection summary={dashboardActivitySummary} variant="dashboard" />
        ) : null}
      </div>

      {summary.archetypeId === 'water_intake' && <WaterProgressSummary summary={summary} />}
      {summary.archetypeId === 'learning' && <LearningMomentumSummary summary={summary} />}

      {preview ? (
        <p
          style={{
            margin: '14px 0 0',
            fontSize: 13,
            color: 'var(--muted-foreground)',
            lineHeight: 1.45,
          }}
        >
          {preview}
        </p>
      ) : null}

      {interactionLevel === 3 ? (
        <LevelThreeActions habitId={summary.habitId} />
      ) : (
        <div style={{ marginTop: 14 }}>
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((open) => !open)}
            style={expanded ? dashboardActionButtonStyle : dashboardPrimaryActionButtonStyle}
          >
            {expanded ? 'Hide' : logActionLabel}
          </button>
        </div>
      )}

      {expanded && interactionLevel < 3 ? (
        <div style={{ marginTop: 12 }}>
          <DashboardHabitLogBridge
            habitId={summary.habitId}
            archetypeId={summary.archetypeId}
            onLogged={handleLogged}
          />
        </div>
      ) : null}

      <Link
        href={overviewHref}
        style={{
          display: 'inline-block',
          marginTop: 12,
          fontSize: 13,
          fontWeight: 600,
          color: 'var(--accent)',
          textDecoration: 'none',
        }}
      >
        Open overview →
      </Link>
    </article>
  )
}
