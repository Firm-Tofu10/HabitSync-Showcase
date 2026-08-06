'use client'

import type { ReactNode } from 'react'

import { OverviewDashboard } from '@/components/layout/dashboard-layout'

export type HabitOverviewLayoutProps = {
  /** Status hero / Current State strip */
  status: ReactNode
  /** Quick log form or primary logging action */
  quickLog?: ReactNode
  /**
   * Progress / visual summary — should follow the shared Overview narrative:
   * Current State → Why → Performance → Long-Term Development → Coaching
   */
  progress?: ReactNode
  /** Expandable analytics / evaluation depth (progressive disclosure) */
  analytics?: ReactNode
  /** Recent Activity timeline (recent execution support) */
  recentActivity?: ReactNode
  /** History links or recent history list */
  history?: ReactNode
  /** Footer panels (personalization, etc.) */
  footer?: ReactNode
}

/**
 * Habit Overview section order (information architecture):
 * Status → Quick Log → Narrative progress → Expandable analytics →
 * Recent Activity → History → Footer
 *
 * Narrative widgets live in `progress` and answer the shared Overview questions
 * while remaining archetype-specialized.
 */
export function HabitOverviewLayout({
  status,
  quickLog,
  progress,
  analytics,
  recentActivity,
  history,
  footer,
}: HabitOverviewLayoutProps) {
  return (
    <OverviewDashboard>
      {status}
      {quickLog}
      {progress}
      {analytics}
      {recentActivity}
      {history}
      {footer}
    </OverviewDashboard>
  )
}
