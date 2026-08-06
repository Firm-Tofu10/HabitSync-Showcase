import type { ActivityArchetypeId } from '@/lib/archetypes/types'
import { CHECKOFF_OUTCOME_COPY } from '@/lib/presentation/checkoff-outcome-presentation'

import { resolveHabitArchetypeId } from './archetype-route-policy'

export type DashboardInteractionLevel = 1 | 2 | 3

const ARCHETYPE_ICONS: Partial<Record<ActivityArchetypeId, string>> = {
  water_intake: '💧',
  sleep: '🌙',
  learning: '📚',
  aim_training: '🎯',
  custom: '✓',
}

/** Maps archetype capability to Progressive Interaction Model level on the Dashboard. */
export function resolveDashboardInteractionLevel(
  archetypeId: ActivityArchetypeId | string | null | undefined
): DashboardInteractionLevel {
  switch (resolveHabitArchetypeId(archetypeId)) {
    case 'water_intake':
    case 'sleep':
    case 'custom':
      return 1
    case 'learning':
      return 2
    case 'aim_training':
      return 3
    default:
      return 3
  }
}

export function getDashboardArchetypeIcon(
  archetypeId: ActivityArchetypeId | string | null | undefined
): string {
  return ARCHETYPE_ICONS[resolveHabitArchetypeId(archetypeId)] ?? '•'
}

export function getDashboardLogActionLabel(
  level: DashboardInteractionLevel,
  archetypeId?: ActivityArchetypeId | string | null
): string {
  const resolved = archetypeId ? resolveHabitArchetypeId(archetypeId) : null

  switch (level) {
    case 1:
      return resolved === 'custom'
        ? CHECKOFF_OUTCOME_COPY.unansweredAction
        : resolved === 'sleep'
          ? 'Log sleep'
          : 'Log'
    case 2:
      return 'Log study'
    default:
      return ''
  }
}

export const DASHBOARD_LEVEL_THREE_ACTIONS = {
  importSession: 'Import Session',
  manualSession: 'Manual Session',
} as const
