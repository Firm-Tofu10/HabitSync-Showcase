import type { ActivityArchetypeId } from '@/lib/archetypes/types'
import type { HabitExpectation } from '@/lib/habits/habit-expectation'
import type { HabitExpectationFrequency } from '@/lib/habits/habit-expectation'
import { expectationToWeeklyStudyMinutes } from '@/lib/habits/habit-expectation-progress'
import { resolveHabitExpectation } from '@/lib/habits/habit-expectation-defaults'
import { isWeeklyMinuteExpectation } from '@/lib/health/expectation-health'

export type ExpectationUnitKind =
  | 'minutes'
  | 'hours'
  | 'sessions'
  | 'completions'
  | 'ounces'
  | 'percent'

export type ExpectationUnitPresentation = {
  frequencyLabel: string
  targetLabel: string
  targetValue: number
  unitKind: ExpectationUnitKind
  unitLabel: string
  formattedTarget: string
}

function frequencyLabel(frequency: HabitExpectationFrequency): string {
  switch (frequency) {
    case 'daily':
      return 'Daily'
    case 'weekly':
      return 'Weekly'
    case 'workdays':
      return 'Workdays'
    case 'custom':
    default:
      return 'Custom'
  }
}

function resolveUnitKind(
  archetypeId: ActivityArchetypeId,
  expectation: HabitExpectation
): ExpectationUnitKind {
  if (isWeeklyMinuteExpectation(expectation, archetypeId)) {
    return 'minutes'
  }
  if (archetypeId === 'sleep') {
    return 'hours'
  }
  if (archetypeId === 'water_intake') {
    return 'ounces'
  }
  if (expectation.frequency === 'weekly' || expectation.frequency === 'workdays') {
    return 'sessions'
  }
  return 'completions'
}

function formatTargetValue(
  unitKind: ExpectationUnitKind,
  expectation: HabitExpectation,
  archetypeId: ActivityArchetypeId
): { targetValue: number; unitLabel: string; formattedTarget: string } {
  switch (unitKind) {
    case 'minutes': {
      const minutes = expectationToWeeklyStudyMinutes(expectation)
      return {
        targetValue: minutes,
        unitLabel: 'minutes',
        formattedTarget: `${minutes} minutes`,
      }
    }
    case 'hours': {
      return {
        targetValue: expectation.targetCount,
        unitLabel: 'hours',
        formattedTarget: `${expectation.targetCount} hours`,
      }
    }
    case 'ounces': {
      return {
        targetValue: expectation.targetCount,
        unitLabel: 'oz',
        formattedTarget: `${expectation.targetCount} oz`,
      }
    }
    case 'sessions': {
      const label = archetypeId === 'learning' ? 'sessions' : 'sessions'
      return {
        targetValue: expectation.targetCount,
        unitLabel: label,
        formattedTarget: `${expectation.targetCount} ${label}`,
      }
    }
    case 'completions':
    default:
      return {
        targetValue: expectation.targetCount,
        unitLabel: expectation.targetCount === 1 ? 'completion' : 'completions',
        formattedTarget: `${expectation.targetCount} ${
          expectation.targetCount === 1 ? 'completion' : 'completions'
        }`,
      }
  }
}

/**
 * Archetype-aware expectation unit presentation — does not change stored targetCount semantics.
 */
export function resolveExpectationUnitPresentation(input: {
  habitName: string
  archetypeId: ActivityArchetypeId
  archetypeConfig: unknown
}): ExpectationUnitPresentation {
  const expectation = resolveHabitExpectation(input.archetypeConfig, input.habitName)
  const unitKind = resolveUnitKind(input.archetypeId, expectation)
  const formatted = formatTargetValue(unitKind, expectation, input.archetypeId)

  return {
    frequencyLabel: frequencyLabel(expectation.frequency),
    targetLabel: expectation.frequency === 'daily' ? 'Minimum' : 'Target',
    targetValue: formatted.targetValue,
    unitKind,
    unitLabel: formatted.unitLabel,
    formattedTarget: formatted.formattedTarget,
  }
}

export function formatExpectationSummary(input: {
  habitName: string
  archetypeId: ActivityArchetypeId
  archetypeConfig: unknown
}): string {
  const presentation = resolveExpectationUnitPresentation(input)
  return `${presentation.frequencyLabel} · ${presentation.formattedTarget}`
}
