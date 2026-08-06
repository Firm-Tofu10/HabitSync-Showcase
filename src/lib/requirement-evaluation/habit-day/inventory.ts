import type { HabitExpectation } from '@/lib/habits/habit-expectation'

import type { HabitDayRequirement } from './types'

/**
 * Configuration bridge: project singular HabitExpectation into the
 * Habit Day–scoped requirement inventory.
 *
 * Rules (ADR-029, Stage 3A amendment):
 * - `daily` → one Habit Day success requirement
 * - `workdays` → one Habit Day success requirement (succeed on this Habit Day;
 *   the period target of N workdays/week remains period-scoped, not inventoried here)
 * - `weekly` / `custom` → empty Habit Day inventory
 *   (period requirements are evaluated by sibling period RE — not here)
 *
 * Empty inventory is **not** vacuous complete (`not_applicable`).
 */
export function resolveHabitDayRequirementInventory(
  expectation: HabitExpectation
): HabitDayRequirement[] {
  if (expectation.frequency !== 'daily' && expectation.frequency !== 'workdays') {
    return []
  }

  const sourceFrequency = expectation.frequency
  return [
    {
      id: `habit_expectation:${sourceFrequency}:habit_day_success`,
      temporalScope: 'habit_day',
      kind: 'habit_day_success',
      // Habit Day success is binary for the singular bridge.
      // Volume/goal thresholds are resolved upstream (Consistency C3).
      targetCount: 1,
      source: 'habit_expectation_bridge',
      sourceFrequency,
    },
  ]
}
