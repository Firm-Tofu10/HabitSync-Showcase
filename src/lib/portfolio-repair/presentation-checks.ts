import type { ActivityArchetypeId } from '@/lib/archetypes/types'

export type OverviewRouteId = 'water_intake' | 'sleep' | 'learning' | 'custom' | 'aim_training'

/**
 * Expected overview route — mirrors habit overview page routing.
 * Sleep name fallback matches production fallback when archetype lags.
 */
export function resolveExpectedOverviewRoute(input: {
  archetypeId: string | null
  habitName: string
}): OverviewRouteId {
  if (input.archetypeId === 'water_intake') {
    return 'water_intake'
  }

  if (input.archetypeId === 'sleep' || input.habitName.trim().toLowerCase() === 'sleep') {
    return 'sleep'
  }

  if (input.archetypeId === 'learning') {
    return 'learning'
  }

  if (input.archetypeId === 'custom') {
    return 'custom'
  }

  return 'aim_training'
}

export function resolveOverviewRouteForArchetype(
  archetypeId: ActivityArchetypeId,
  habitName: string
): OverviewRouteId {
  return resolveExpectedOverviewRoute({ archetypeId, habitName })
}

/** Archetypes with dedicated Recent Activity timeline builders. */
export function isTimelineCompatibleArchetype(archetypeId: string | null): boolean {
  return (
    archetypeId === 'learning' ||
    archetypeId === 'water_intake' ||
    archetypeId === 'sleep' ||
    archetypeId === 'aim_training' ||
    archetypeId === 'custom'
  )
}

export function resolveLoggerSourceForArchetype(archetypeId: string | null): string {
  switch (archetypeId) {
    case 'sleep':
      return 'sleep'
    case 'water_intake':
      return 'water_intake'
    case 'learning':
      return 'learning'
    case 'aim_training':
      return 'aim_training'
    case 'custom':
    default:
      return 'custom_checkoff'
  }
}
