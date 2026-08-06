import { findAlphaPortfolioHabitSpecByName } from '@/lib/alpha/alpha-portfolio-config'

import type { ArchetypeActivityTypeId } from './activity-types'
import { resolveRecommendedActivityTypeId } from './activity-types'
import type { ActivityArchetypeId } from './types'

const ALPHA_RECOMMENDED_ACTIVITY_TYPES: Record<string, ArchetypeActivityTypeId> = {
  'boot.dev': 'coding',
  'habitsync development': 'architecture',
  'sql practice': 'coding',
  traderforge: 'coding',
  keypass: 'coding',
  'cybersecurity documentation': 'documentation',
}

function normalizeHabitName(value: string): string {
  return value.trim().toLowerCase()
}

export function resolveDefaultRecommendedActivityTypeForName(
  habitName: string
): ArchetypeActivityTypeId | null {
  const normalized = normalizeHabitName(habitName)
  const direct = ALPHA_RECOMMENDED_ACTIVITY_TYPES[normalized]
  if (direct) {
    return direct
  }

  const portfolioSpec = findAlphaPortfolioHabitSpecByName(habitName)
  if (portfolioSpec) {
    const bySpecName = ALPHA_RECOMMENDED_ACTIVITY_TYPES[normalizeHabitName(portfolioSpec.name)]
    if (bySpecName) {
      return bySpecName
    }

    for (const legacyName of portfolioSpec.legacyNames ?? []) {
      const byLegacy = ALPHA_RECOMMENDED_ACTIVITY_TYPES[normalizeHabitName(legacyName)]
      if (byLegacy) {
        return byLegacy
      }
    }
  }

  return null
}

export function resolveHabitRecommendedActivityType(
  archetypeId: ActivityArchetypeId,
  archetypeConfig: unknown,
  habitName: string
): ArchetypeActivityTypeId | null {
  const fallback = resolveDefaultRecommendedActivityTypeForName(habitName)
  return resolveRecommendedActivityTypeId(archetypeId, archetypeConfig, fallback)
}
