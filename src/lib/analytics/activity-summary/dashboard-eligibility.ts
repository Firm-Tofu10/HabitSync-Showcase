import {
  getActivityArchetypeOrDefault,
} from '@/lib/archetypes/registry'
import type { ActivityArchetypeId } from '@/lib/archetypes/types'

/** Archetypes with implemented platform dashboard summaries (Phase 6E). */
export const PLATFORM_DASHBOARD_ARCHETYPE_IDS: ActivityArchetypeId[] = [
  'aim_training',
  'water_intake',
  'sleep',
  'learning',
  'custom',
]

export function supportsPlatformDashboard(
  archetypeId: string | null | undefined
): boolean {
  // Legacy habits may have null archetype — same default as buildHabitPlatformSummary.
  const archetype = getActivityArchetypeOrDefault(archetypeId)

  if (archetype.status !== 'active') {
    return false
  }

  return PLATFORM_DASHBOARD_ARCHETYPE_IDS.includes(archetype.id)
}

export function filterHabitsForPlatformDashboard<
  THabit extends { activity_archetype_id?: string | null }
>(habits: THabit[]): THabit[] {
  return habits.filter((habit) =>
    supportsPlatformDashboard(habit.activity_archetype_id)
  )
}
