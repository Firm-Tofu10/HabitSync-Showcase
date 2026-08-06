import { findAlphaPortfolioHabitSpecByName } from '@/lib/alpha/alpha-portfolio-config'

/** Alpha portfolio habits with meaningful measurable progress units. */
const ALPHA_RECOMMENDED_LEARNING_PROGRESS_UNITS: Record<string, string> = {
  'boot.dev': 'Lessons',
  'sql practice': 'Modules',
}

function normalizeHabitName(value: string): string {
  return value.trim().toLowerCase()
}

export function resolveDefaultRecommendedLearningProgressUnitForName(
  habitName: string
): string | null {
  const normalized = normalizeHabitName(habitName)
  const direct = ALPHA_RECOMMENDED_LEARNING_PROGRESS_UNITS[normalized]
  if (direct) {
    return direct
  }

  const portfolioSpec = findAlphaPortfolioHabitSpecByName(habitName)
  if (portfolioSpec) {
    const bySpecName =
      ALPHA_RECOMMENDED_LEARNING_PROGRESS_UNITS[normalizeHabitName(portfolioSpec.name)]
    if (bySpecName) {
      return bySpecName
    }

    for (const legacyName of portfolioSpec.legacyNames ?? []) {
      const byLegacy =
        ALPHA_RECOMMENDED_LEARNING_PROGRESS_UNITS[normalizeHabitName(legacyName)]
      if (byLegacy) {
        return byLegacy
      }
    }
  }

  return null
}
