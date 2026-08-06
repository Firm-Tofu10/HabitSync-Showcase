import { findAlphaPortfolioHabitSpecByName } from '@/lib/alpha/alpha-portfolio-config'
import { readPortfolioCadenceFromConfig } from '@/lib/alpha/cadence'

import {
  defaultTargetCountForFrequency,
  readHabitExpectationFromConfig,
  type HabitExpectation,
  type HabitExpectationFrequency,
  type HabitExpectationPriority,
} from './habit-expectation'

type HabitExpectationDefaultSpec = {
  frequency: HabitExpectationFrequency
  targetCount?: number
  deliberatePractice?: boolean
  priority: HabitExpectationPriority
}

const ALPHA_HABIT_EXPECTATION_DEFAULTS: Record<string, HabitExpectationDefaultSpec> = {
  'boot.dev': {
    frequency: 'weekly',
    targetCount: 120,
    priority: 'high',
    deliberatePractice: true,
  },
  'habitsync development': {
    frequency: 'daily',
    priority: 'high',
    deliberatePractice: true,
  },
  'sql practice': {
    frequency: 'weekly',
    targetCount: 2,
    priority: 'medium',
    deliberatePractice: true,
  },
  traderforge: {
    frequency: 'weekly',
    priority: 'medium',
  },
  keypass: {
    frequency: 'weekly',
    priority: 'medium',
  },
  'cybersecurity documentation': {
    frequency: 'daily',
    priority: 'medium',
  },
  'water intake': {
    frequency: 'daily',
    priority: 'maintenance',
  },
  water: {
    frequency: 'daily',
    priority: 'maintenance',
  },
  gym: {
    frequency: 'weekly',
    targetCount: 2,
    priority: 'medium',
  },
  'rock climbing': {
    frequency: 'weekly',
    targetCount: 2,
    priority: 'medium',
    deliberatePractice: true,
  },
  'aim training': {
    frequency: 'daily',
    priority: 'high',
    deliberatePractice: true,
  },
  sleep: {
    frequency: 'daily',
    priority: 'maintenance',
  },
  'reading / audiobooks': {
    frequency: 'daily',
    priority: 'low',
  },
  reading: {
    frequency: 'daily',
    priority: 'low',
  },
  podcasts: {
    frequency: 'daily',
    priority: 'low',
  },
  'pack lunch': {
    frequency: 'workdays',
    priority: 'medium',
  },
  'on time to work': {
    frequency: 'workdays',
    priority: 'medium',
  },
  'on-time for work': {
    frequency: 'workdays',
    priority: 'medium',
  },
}

function normalizeHabitName(value: string): string {
  return value.trim().toLowerCase()
}

function cadencePresetToExpectationFrequency(
  preset: 'daily' | 'weekly' | 'workdays'
): HabitExpectationFrequency {
  return preset
}

function buildExpectationFromSpec(spec: HabitExpectationDefaultSpec): HabitExpectation {
  return {
    frequency: spec.frequency,
    targetCount: spec.targetCount ?? defaultTargetCountForFrequency(spec.frequency),
    deliberatePractice: spec.deliberatePractice ?? false,
    priority: spec.priority,
  }
}

export function resolveDefaultHabitExpectationForName(
  habitName: string
): HabitExpectation | null {
  const normalized = normalizeHabitName(habitName)
  const direct = ALPHA_HABIT_EXPECTATION_DEFAULTS[normalized]
  if (direct) {
    return buildExpectationFromSpec(direct)
  }

  const portfolioSpec = findAlphaPortfolioHabitSpecByName(habitName)
  if (portfolioSpec) {
    const bySpecName = ALPHA_HABIT_EXPECTATION_DEFAULTS[normalizeHabitName(portfolioSpec.name)]
    if (bySpecName) {
      return buildExpectationFromSpec(bySpecName)
    }

    for (const legacyName of portfolioSpec.legacyNames ?? []) {
      const byLegacy = ALPHA_HABIT_EXPECTATION_DEFAULTS[normalizeHabitName(legacyName)]
      if (byLegacy) {
        return buildExpectationFromSpec(byLegacy)
      }
    }

    return buildExpectationFromSpec({
      frequency: cadencePresetToExpectationFrequency(portfolioSpec.cadence),
      priority: 'medium',
    })
  }

  return null
}

export function resolveHabitExpectation(
  archetypeConfig: unknown,
  habitName: string
): HabitExpectation {
  const fromConfig = readHabitExpectationFromConfig(archetypeConfig)
  if (fromConfig) {
    return fromConfig
  }

  const fromDefaults = resolveDefaultHabitExpectationForName(habitName)
  if (fromDefaults) {
    return fromDefaults
  }

  const cadence = readPortfolioCadenceFromConfig(archetypeConfig)
  if (cadence) {
    const frequency = cadencePresetToExpectationFrequency(cadence.preset)
    return {
      frequency,
      targetCount: defaultTargetCountForFrequency(frequency),
      deliberatePractice: false,
      priority: 'medium',
    }
  }

  return {
    frequency: 'daily',
    targetCount: 1,
    deliberatePractice: false,
    priority: 'medium',
  }
}
