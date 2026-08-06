import type { ActivityArchetypeId } from '@/lib/archetypes/types'
import type { HabitActivitySummary } from '@/lib/analytics/activity-summary'
import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import {
  buildSharedHabitPresentation,
  type SharedHabitPresentation,
} from '@/lib/archetypes/shared-habit-presentation'
import {
  DASHBOARD_BUILDING_HISTORY_LABEL,
  DASHBOARD_BUILDING_HISTORY_TRUST_NOTE,
  getHistoricalHabitMigrationRecord,
  isHabitBuildingHistoryRecord,
  type HistoricalHabitMigrationRecord,
} from '@/lib/alpha/historical-habit-migration'

import {
  formatCompactStreakLabel,
  formatCanonicalOrActiveStreakLabel,
  resolveCanonicalOrActiveStreak,
  resolveHierarchicalStreakPresentation,
} from './hierarchical-streak'

/** Re-export — thin adapters over canonical hierarchical presentation. */
export {
  formatCanonicalOrActiveStreakLabel,
  formatCompactStreakLabel,
  resolveCanonicalOrActiveStreak,
  resolveHierarchicalStreakPresentation,
}

/** Prefer Platform Summary shared presentation; rebuild only for incomplete fixtures. */
function sharedPresentationOf(summary: HabitPlatformSummary): SharedHabitPresentation {
  return summary.sharedPresentation ?? buildSharedHabitPresentation(summary)
}

const GENERIC_COACHING_LINES = new Set([
  'No urgent regressions flagged today.',
  'No major blockers detected this week.',
  'No major concerns — keep steady logging.',
  'Insufficient data for personalized coaching.',
  'Coaching unavailable for this archetype.',
  'Solid foundation — keep executing the plan.',
  'Continue logging activity.',
  'Build a consistent logging habit.',
])

const PLACEHOLDER_METRIC_VALUES = new Set([
  'No completions yet',
  'No data yet',
  'No data recorded yet',
  'No samples recorded yet',
])

const DASHBOARD_HIDDEN_METRIC_LABELS: Partial<Record<ActivityArchetypeId, readonly string[]>> = {
  aim_training: ['This month', 'Longest streak'],
  custom: ['This month', 'Longest streak'],
  learning: ['Last completion', 'This month', 'Lessons today', 'Longest streak'],
  water_intake: [],
  sleep: [],
}

const DASHBOARD_EMPTY_ACTIVITY_COPY: Partial<Record<ActivityArchetypeId, string>> = {
  aim_training: 'Ready for your first session.',
  learning: 'Ready for your first study block.',
  water_intake: 'Log water to start tracking today.',
  sleep: 'Log sleep to start tracking tonight.',
  custom: 'Ready for your first checkoff.',
}

export function isGenericDashboardCoachingLine(value: string | null | undefined): boolean {
  const trimmed = value?.trim()
  if (!trimmed) {
    return true
  }
  return GENERIC_COACHING_LINES.has(trimmed)
}

export function formatDashboardMetricValue(
  label: string,
  value: string,
  archetypeId: ActivityArchetypeId
): string {
  if (PLACEHOLDER_METRIC_VALUES.has(value)) {
    return DASHBOARD_EMPTY_ACTIVITY_COPY[archetypeId] ?? 'Ready to get started.'
  }

  if (label === 'Current streak' && (value === '0 days' || value === '0 weeks' || value === '0 months')) {
    return 'Start today'
  }

  if (label === 'Longest streak' && (value === '0 days' || value === '0 weeks' || value === '0 months')) {
    return DASHBOARD_EMPTY_ACTIVITY_COPY[archetypeId] ?? 'Ready to get started.'
  }

  return value
}

export function habitHasDashboardActivity(summary: HabitPlatformSummary): boolean {
  const streak = summary.activitySummary.currentStreak ?? 0
  const weekCount = summary.activitySummary.weekCount ?? 0

  if (streak > 0 || weekCount > 0) {
    return true
  }

  return summary.activitySummary.metrics.some((metric) => {
    if (PLACEHOLDER_METRIC_VALUES.has(metric.value)) {
      return false
    }
    if (metric.value === '0 days' || metric.value === '0') {
      return false
    }
    return true
  })
}

export function resolveDashboardFocusLine(
  summary: HabitPlatformSummary
): string | null {
  return sharedPresentationOf(summary).focusLine
}

export function resolveDashboardCoachingPreview(
  summary: HabitPlatformSummary
): string | null {
  if (summary.archetypeId !== 'aim_training') {
    return null
  }

  const preview = sharedPresentationOf(summary).coachingPrimarySummary
  if (!preview || isGenericDashboardCoachingLine(preview)) {
    return null
  }

  if (/no major wins detected yet/i.test(preview)) {
    return null
  }

  return preview
}

export function shouldShowDashboardActivitySummary(archetypeId: ActivityArchetypeId): boolean {
  return (
    archetypeId !== 'water_intake' &&
    archetypeId !== 'sleep' &&
    archetypeId !== 'learning'
  )
}

/** Thin adapter — Current streak metrics use shared Platform Summary compactLabel. */
function presentCurrentStreakMetricValue(
  existingValue: string,
  platformSummary: HabitPlatformSummary
): string {
  const shared = sharedPresentationOf(platformSummary)
  return shared.streak.compactLabel || existingValue
}

export function prepareDashboardActivitySummary(
  summary: HabitActivitySummary,
  platformSummary: HabitPlatformSummary
): HabitActivitySummary | null {
  if (!shouldShowDashboardActivitySummary(summary.archetypeId)) {
    return null
  }

  if (!habitHasDashboardActivity(platformSummary)) {
    return {
      ...summary,
      title: 'At a glance',
      metrics: [
        {
          label: 'Getting started',
          value:
            DASHBOARD_EMPTY_ACTIVITY_COPY[summary.archetypeId] ?? 'Ready to get started.',
          group: 'activity',
        },
      ],
    }
  }

  const hidden = new Set(DASHBOARD_HIDDEN_METRIC_LABELS[summary.archetypeId] ?? [])
  const metrics = summary.metrics
    .filter((metric) => !hidden.has(metric.label))
    .map((metric) => {
      const value =
        metric.label === 'Current streak'
          ? presentCurrentStreakMetricValue(metric.value, platformSummary)
          : metric.value
      return {
        ...metric,
        value: formatDashboardMetricValue(metric.label, value, summary.archetypeId),
      }
    })

  if (metrics.length === 0) {
    return null
  }

  return {
    ...summary,
    title: 'At a glance',
    metrics,
  }
}

export function resolveDashboardTrustNote(
  summary: HabitPlatformSummary
): string | null {
  const record = getHistoricalHabitMigrationRecord(summary.habitName)

  if (!habitHasDashboardActivity(summary)) {
    return record?.trustNote ?? DASHBOARD_BUILDING_HISTORY_TRUST_NOTE
  }

  return record?.trustNote ?? null
}

export function resolveBuildingHistoryPresentationLabel(
  summary: HabitPlatformSummary
): string {
  if (!habitHasDashboardActivity(summary)) {
    return 'Not enough evidence yet'
  }

  const activeDaysThisMonth = summary.habitConsistency.activeDaysThisMonth
  if (
    typeof activeDaysThisMonth === 'number' &&
    activeDaysThisMonth > 0 &&
    activeDaysThisMonth <= 7
  ) {
    return 'First week of tracking'
  }

  return DASHBOARD_BUILDING_HISTORY_LABEL
}

export function resolveDashboardStatusBadge(
  summary: HabitPlatformSummary
): 'building_history' | null {
  const record = getHistoricalHabitMigrationRecord(summary.habitName)

  if (!habitHasDashboardActivity(summary) || isHabitBuildingHistoryRecord(record)) {
    return 'building_history'
  }

  return null
}

export type DashboardStreakBadge = {
  icon: string
  label: string
  /**
   * Which streak is shown on the primary badge.
   * `consistency` = opportunity/canonical window streak; `active` = Active Streak fallback
   * or AF Shared Streak presentation (day/week via contribution).
   */
  kind: 'consistency' | 'active'
}

/**
 * Thin adapter over Platform Summary shared presentation.
 * Solo → sharedPresentation.streak; AF Shared Streak → sharedPresentation.sharedStreak.
 */
export function resolveDashboardStreakBadge(
  summary: HabitPlatformSummary
): DashboardStreakBadge {
  const sharedPresentation = sharedPresentationOf(summary)
  const shared = sharedPresentation.sharedStreak
  if (shared) {
    return {
      icon: shared.primaryIcon,
      label: shared.compactLabel,
      kind: 'active',
    }
  }

  const presentation = sharedPresentation.streak
  return {
    icon: presentation.primaryIcon,
    label: presentation.compactLabel,
    kind: presentation.isOpportunityBased ? 'consistency' : 'active',
  }
}

export function shouldSoftenDashboardHealthScore(
  summary: HabitPlatformSummary
): boolean {
  return !habitHasDashboardActivity(summary)
}

export function getHistoricalHabitMigrationRecordForHabit(
  habitName: string
): HistoricalHabitMigrationRecord | null {
  return getHistoricalHabitMigrationRecord(habitName)
}

export const dashboardActionButtonStyle = {
  padding: '9px 14px',
  borderRadius: 8,
  border: '1px solid var(--border)',
  background: 'var(--surface)',
  color: 'var(--foreground)',
  cursor: 'pointer',
  fontWeight: 600,
  fontSize: 13,
  lineHeight: 1.2,
  textDecoration: 'none',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
} as const

export const dashboardPrimaryActionButtonStyle = {
  ...dashboardActionButtonStyle,
  border: 'none',
  background: 'var(--accent)',
  color: '#fff',
} as const
