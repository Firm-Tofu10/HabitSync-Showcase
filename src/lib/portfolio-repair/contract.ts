import {
  ALPHA_PORTFOLIO_GOALS,
  listAlphaPortfolioHabitSpecs,
  resolveAlphaPortfolioArchetypeId,
} from '@/lib/alpha/alpha-portfolio-config'
import {
  ALPHA_VACATION_ACTIVE_HABIT_NAMES,
  ALPHA_VACATION_PAUSED_HABIT_NAMES,
} from '@/lib/capacity/vacation-active-habits'
import { buildArchetypeConfiguration } from '@/lib/archetypes/configuration'
import type { ActivityArchetypeId } from '@/lib/archetypes/types'

import type { ExpectedCompletionGroup, ExpectedPortfolioHabit, PortfolioContract } from './types'

export function buildAlphaPortfolioContract(): PortfolioContract {
  const habits: ExpectedPortfolioHabit[] = listAlphaPortfolioHabitSpecs().map((spec) => ({
    specName: spec.name,
    legacyNames: spec.legacyNames ?? [],
    expectedArchetypeId: resolveAlphaPortfolioArchetypeId(spec.archetype),
    cadence: spec.cadence,
  }))

  const completionGroups: ExpectedCompletionGroup[] = ALPHA_PORTFOLIO_GOALS.flatMap((goal) =>
    (goal.completionGroups ?? []).map((group) => ({
      goalTitle: goal.title,
      name: group.name,
      memberHabitNames: group.memberHabitNames,
    }))
  )

  return {
    habits,
    completionGroups,
    vacationActiveHabitNames: ALPHA_VACATION_ACTIVE_HABIT_NAMES,
    vacationPausedHabitNames: ALPHA_VACATION_PAUSED_HABIT_NAMES,
  }
}

export function getCanonicalMetricNamesForArchetype(
  archetypeId: ActivityArchetypeId
): readonly string[] {
  return buildArchetypeConfiguration(archetypeId).metrics.map((metric) => metric.name)
}

/** Legacy custom-archetype metric retained after migration — detect only in Phase 1. */
export const LEGACY_RETIRABLE_METRIC_NAMES = ['Progress'] as const
