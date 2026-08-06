/**
 * Presentation helpers for Dashboard Quick Actions.
 * Launches existing workflows only — no new domain logic.
 */

import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import type { FocusRecommendation } from '@/lib/focus'
import {
  resolveDashboardInteractionLevel,
  type DashboardInteractionLevel,
} from '@/lib/navigation/dashboard-interaction-policy'
import { habitSectionPath } from '@/lib/navigation/habit-routes'

export type QuickActionId =
  | 'quickLog'
  | 'newHabit'
  | 'vacation'
  | 'timeZone'
  | 'import'
  | 'manual'

export type QuickActionPanel = 'quickLog' | 'newHabit' | 'vacation' | 'timeZone'

export type QuickLogTarget = {
  habitId: string
  habitName: string
  archetypeId: string
  interactionLevel: DashboardInteractionLevel
  overviewHref: string
  importHref: string
  manualHref: string
}

export type AimSessionTarget = {
  habitId: string
  habitName: string
  importHref: string
  manualHref: string
}

/** Top Remaining Focus habit — fastest daily logging entry. */
export function resolveQuickLogTarget(
  remaining: readonly FocusRecommendation[]
): QuickLogTarget | null {
  const top = remaining[0]
  if (!top) return null

  const { summary, href } = top.navigable
  return {
    habitId: summary.habitId,
    habitName: summary.habitName,
    archetypeId: summary.archetypeId,
    interactionLevel: resolveDashboardInteractionLevel(summary.archetypeId),
    overviewHref: href,
    importHref: habitSectionPath(summary.habitId, 'import'),
    manualHref: habitSectionPath(summary.habitId, 'settings'),
  }
}

/** First Aim habit available for Import / Manual Session actions. */
export function resolveAimSessionTarget(
  summaries: readonly HabitPlatformSummary[]
): AimSessionTarget | null {
  const aim = summaries.find((summary) => summary.archetypeId === 'aim_training')
  if (!aim) return null

  return {
    habitId: aim.habitId,
    habitName: aim.habitName,
    importHref: habitSectionPath(aim.habitId, 'import'),
    manualHref: habitSectionPath(aim.habitId, 'settings'),
  }
}

/** Prefer Remaining Aim target; fall back to any Aim habit in summaries. */
export function resolveImportManualTarget(
  remaining: readonly FocusRecommendation[],
  summaries: readonly HabitPlatformSummary[]
): AimSessionTarget | null {
  const remainingAim = remaining.find(
    (item) => item.navigable.summary.archetypeId === 'aim_training'
  )
  if (remainingAim) {
    const { summary } = remainingAim.navigable
    return {
      habitId: summary.habitId,
      habitName: summary.habitName,
      importHref: habitSectionPath(summary.habitId, 'import'),
      manualHref: habitSectionPath(summary.habitId, 'settings'),
    }
  }
  return resolveAimSessionTarget(summaries)
}
