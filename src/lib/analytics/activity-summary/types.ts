import type { ActivityArchetypeId } from '@/lib/archetypes/types'

/** Presentation grouping for dashboard activity vs consistency metrics. */
export type ActivitySummaryMetricGroup = 'activity' | 'consistency' | 'general'

/** One row in a multi-metric activity summary card. */
export type ActivitySummaryMetric = {
  label: string
  value: string
  sublabel?: string
  group?: ActivitySummaryMetricGroup
}

/**
 * Universal activity summary contract — every archetype maps into this shape.
 * Presentation only; underlying analytics are unchanged.
 */
export type HabitActivitySummary = {
  archetypeId: ActivityArchetypeId
  title: string
  /**
   * Optional clarifying line under the title (presentation only).
   * Used to separate Consistency (attendance) from Form/Health.
   */
  subtitle?: string
  metrics: ActivitySummaryMetric[]
  /** Distinct active days in the current week (Mon–Sun). */
  weekCount: number | null
  /** Distinct active days in the current calendar month. */
  monthCount: number | null
  /** Checkoff session entries in the current calendar week when applicable. */
  weekSessionCount?: number | null
  /**
   * Current streak for presentation — opportunity/canonical window streak when
   * `consistencyStreak` was resolved into the summary; otherwise Active Streak
   * (ADR-002 today-inactive fallback).
   */
  currentStreak: number | null
  /**
   * Longest consecutive-day streak in history when computable from source data.
   * null when not yet implemented for an archetype — see docs/activity-summary.md.
   */
  longestStreak: number | null
  status?: string
  trend?: string
}

export type HealthStatusPresentation = {
  label: string
  description: string
}
