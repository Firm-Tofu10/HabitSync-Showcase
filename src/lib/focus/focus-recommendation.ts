import type { DashboardNavigableSummary } from '@/lib/presentation/dashboard-portfolio-groups'
import type { TodaysFocusProgressSummary } from '@/lib/presentation/dashboard-today-completion'

export const TODAYS_FOCUS_MIN = 3
export const TODAYS_FOCUS_MAX = 5

export type FocusRecommendationReason =
  | 'expected_today'
  | 'completion_group'
  | 'equivalent_remaining'
  | 'alternative_fulfillment'
  | 'high_priority'
  | 'maintenance'
  | 'goal_support'
  | 'deliberate_practice'

export type AlternativeFulfillmentFocusDetail = {
  clusterLabel: string
  clusterProgress: number
  targetCount: number
  contributors: Array<{ habitId: string; habitName: string; count: number }>
}

export type FocusRecommendation = {
  habitId: string
  navigable: DashboardNavigableSummary
  priority: number
  reason: FocusRecommendationReason
  recommendation: string
  alternativeFulfillment?: AlternativeFulfillmentFocusDetail
}

export type FocusPlanningRecommendation = {
  habitId: string
  navigable: DashboardNavigableSummary
  periodLabel: string
  headline: string
  guidance: string
}

export type TodaysFocusPresentation = {
  completedToday: FocusRecommendation[]
  /** Highest-priority remaining habits shown by default (capped at TODAYS_FOCUS_MAX). */
  remaining: FocusRecommendation[]
  /**
   * Lower-priority remaining habits after the default preview window.
   * Presentation-only — ranking and Focus Progress are unchanged.
   */
  remainingOverflow: FocusRecommendation[]
  needsPlanningNextPeriod: FocusPlanningRecommendation[]
  needsPlanningSectionLabel: string
  progress: TodaysFocusProgressSummary
}
