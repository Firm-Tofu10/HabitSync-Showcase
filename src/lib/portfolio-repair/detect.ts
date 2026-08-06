import {
  findAlphaPortfolioHabitSpecByName,
  normalizeAlphaPortfolioName,
} from '@/lib/alpha/alpha-portfolio-config'
import { readPortfolioCadenceFromConfig } from '@/lib/alpha/cadence'
import {
  ALPHA_PORTFOLIO_RELATIONSHIPS,
  OBSOLETE_PROJECT_EQUIVALENT_HABIT_NAMES,
} from '@/lib/habits/habit-relationship-defaults'
import {
  hasHabitExpectationInConfig,
  readHabitExpectationFromConfig,
  type HabitExpectationFrequency,
} from '@/lib/habits/habit-expectation'
import { isHabitRelationshipType } from '@/lib/habits/habit-relationship-types'
import { parseGoalConfig } from '@/lib/goals/goal-completion-groups'
import { resolveAlphaGoalCompletionGroupConfigs } from '@/lib/goals/goal-completion-group-defaults'

import { buildAlphaPortfolioContract, getCanonicalMetricNamesForArchetype, LEGACY_RETIRABLE_METRIC_NAMES } from './contract'
import {
  isTimelineCompatibleArchetype,
  resolveExpectedOverviewRoute,
  resolveLoggerSourceForArchetype,
  resolveOverviewRouteForArchetype,
} from './presentation-checks'
import type {
  ExpectedPortfolioHabit,
  InspectedHabit,
  PortfolioContract,
  PortfolioDriftItem,
  PortfolioInspectionSnapshot,
} from './types'

const VALID_EXPECTATION_FREQUENCIES: HabitExpectationFrequency[] = [
  'daily',
  'weekly',
  'workdays',
  'custom',
]

const LEGACY_BOOT_DEV_EXPECTATION = {
  frequency: 'daily' as const,
  targetCount: 1,
  deliberatePractice: true,
  priority: 'high' as const,
}

function findHabitForExpectedSpec(
  habits: readonly InspectedHabit[],
  expected: ExpectedPortfolioHabit
): InspectedHabit | null {
  const lookupNames = [expected.specName, ...expected.legacyNames]

  for (const name of lookupNames) {
    const normalized = normalizeAlphaPortfolioName(name)
    const match = habits.find(
      (habit) => normalizeAlphaPortfolioName(habit.name) === normalized
    )
    if (match) {
      return match
    }
  }

  return null
}

function indexHabitsById(habits: readonly InspectedHabit[]): Map<string, InspectedHabit> {
  return new Map(habits.map((habit) => [habit.id, habit]))
}

function metricsForHabit(
  snapshot: PortfolioInspectionSnapshot,
  habitId: string
): PortfolioInspectionSnapshot['metrics'] {
  return snapshot.metrics.filter((metric) => metric.habitId === habitId)
}

function detectArchetypeDrift(
  snapshot: PortfolioInspectionSnapshot,
  contract: PortfolioContract
): PortfolioDriftItem[] {
  const items: PortfolioDriftItem[] = []

  for (const expected of contract.habits) {
    const habit = findHabitForExpectedSpec(snapshot.habits, expected)

    if (!habit) {
      items.push({
        category: 'archetypes',
        severity: 'error',
        code: 'missing_portfolio_habit',
        message: `Alpha portfolio habit "${expected.specName}" is missing.`,
        repairable: true,
        habitName: expected.specName,
      })
      continue
    }

    if (habit.name !== expected.specName) {
      items.push({
        category: 'archetypes',
        severity: 'warning',
        code: 'legacy_habit_name',
        message: `Habit "${habit.name}" should be renamed to "${expected.specName}".`,
        repairable: true,
        habitId: habit.id,
        habitName: habit.name,
      })
    }

    if (habit.activityArchetypeId !== expected.expectedArchetypeId) {
      items.push({
        category: 'archetypes',
        severity: 'error',
        code: 'incorrect_archetype',
        message: `Habit "${expected.specName}" has archetype "${habit.activityArchetypeId ?? 'null'}" — expected "${expected.expectedArchetypeId}".`,
        repairable: true,
        habitId: habit.id,
        habitName: habit.name,
      })
    }

    const cadence = readPortfolioCadenceFromConfig(habit.archetypeConfig)
    if (!cadence) {
      items.push({
        category: 'archetypes',
        severity: 'warning',
        code: 'missing_portfolio_cadence',
        message: `Habit "${habit.name}" is missing portfolioCadence in archetype_config.`,
        repairable: true,
        habitId: habit.id,
        habitName: habit.name,
      })
    }
  }

  return items
}

function detectMetricDrift(
  snapshot: PortfolioInspectionSnapshot,
  contract: PortfolioContract
): PortfolioDriftItem[] {
  const items: PortfolioDriftItem[] = []

  for (const expected of contract.habits) {
    const habit = findHabitForExpectedSpec(snapshot.habits, expected)
    if (!habit) {
      continue
    }

    const habitMetrics = metricsForHabit(snapshot, habit.id)
    const names = habitMetrics.map((metric) => metric.name)
    const canonicalNames = getCanonicalMetricNamesForArchetype(expected.expectedArchetypeId)

    for (const canonicalName of canonicalNames) {
      if (!names.includes(canonicalName)) {
        items.push({
          category: 'metrics',
          severity: 'error',
          code: 'missing_canonical_metric',
          message: `Habit "${habit.name}" is missing metric "${canonicalName}".`,
          repairable: true,
          habitId: habit.id,
          habitName: habit.name,
        })
      }
    }

    const normalizedCounts = new Map<string, number>()
    for (const name of names) {
      const key = name.trim().toLowerCase()
      normalizedCounts.set(key, (normalizedCounts.get(key) ?? 0) + 1)
    }

    for (const [name, count] of normalizedCounts) {
      if (count > 1) {
        const displayName = habitMetrics.find(
          (metric) => metric.name.trim().toLowerCase() === name
        )?.name
        items.push({
          category: 'metrics',
          severity: 'error',
          code: 'duplicate_metric',
          message: `Habit "${habit.name}" has duplicate metric "${displayName ?? name}".`,
          repairable: false,
          habitId: habit.id,
          habitName: habit.name,
        })
      }
    }

    for (const legacyName of LEGACY_RETIRABLE_METRIC_NAMES) {
      if (
        names.includes(legacyName) &&
        expected.expectedArchetypeId !== 'custom' &&
        !canonicalNames.includes(legacyName)
      ) {
        items.push({
          category: 'metrics',
          severity: 'warning',
          code: 'legacy_metric_retirable',
          message: `Habit "${habit.name}" retains legacy metric "${legacyName}" after archetype migration.`,
          repairable: false,
          habitId: habit.id,
          habitName: habit.name,
        })
      }
    }
  }

  return items
}

function detectExpectationDrift(snapshot: PortfolioInspectionSnapshot): PortfolioDriftItem[] {
  const items: PortfolioDriftItem[] = []

  for (const habit of snapshot.habits) {
    const spec = findAlphaPortfolioHabitSpecByName(habit.name)
    if (!spec) {
      continue
    }

    if (!hasHabitExpectationInConfig(habit.archetypeConfig)) {
      items.push({
        category: 'expectations',
        severity: 'error',
        code: 'missing_habit_expectation',
        message: `Habit "${habit.name}" is missing habitExpectation in archetype_config.`,
        repairable: true,
        habitId: habit.id,
        habitName: habit.name,
      })
      continue
    }

    const expectation = readHabitExpectationFromConfig(habit.archetypeConfig)
    if (!expectation) {
      continue
    }

    if (!VALID_EXPECTATION_FREQUENCIES.includes(expectation.frequency)) {
      items.push({
        category: 'expectations',
        severity: 'error',
        code: 'invalid_expectation_frequency',
        message: `Habit "${habit.name}" has invalid expectation frequency "${expectation.frequency}".`,
        repairable: true,
        habitId: habit.id,
        habitName: habit.name,
      })
    }

    if (expectation.targetCount <= 0) {
      items.push({
        category: 'expectations',
        severity: 'error',
        code: 'invalid_expectation_target',
        message: `Habit "${habit.name}" has invalid expectation targetCount ${expectation.targetCount}.`,
        repairable: true,
        habitId: habit.id,
        habitName: habit.name,
      })
    }

    if (
      normalizeAlphaPortfolioName(habit.name) === normalizeAlphaPortfolioName('Boot.dev') &&
      expectation.frequency === LEGACY_BOOT_DEV_EXPECTATION.frequency &&
      expectation.targetCount === LEGACY_BOOT_DEV_EXPECTATION.targetCount
    ) {
      items.push({
        category: 'expectations',
        severity: 'warning',
        code: 'legacy_bootdev_expectation',
        message: 'Boot.dev still uses legacy daily/1 expectation — expected weekly/120 minutes.',
        repairable: true,
        habitId: habit.id,
        habitName: habit.name,
      })
    }
  }

  return items
}

function detectRelationshipDrift(snapshot: PortfolioInspectionSnapshot): PortfolioDriftItem[] {
  const items: PortfolioDriftItem[] = []
  const habitsById = indexHabitsById(snapshot.habits)
  const habitIdsByName: Record<string, string> = {}

  for (const habit of snapshot.habits) {
    habitIdsByName[habit.name] = habit.id
    const spec = findAlphaPortfolioHabitSpecByName(habit.name)
    if (spec) {
      habitIdsByName[spec.name] = habit.id
    }
  }

  for (const relationship of snapshot.relationships) {
    if (!isHabitRelationshipType(relationship.relationshipType)) {
      items.push({
        category: 'relationships',
        severity: 'error',
        code: 'invalid_relationship_type',
        message: `Relationship ${relationship.id} uses invalid type "${relationship.relationshipType}".`,
        repairable: false,
      })
      continue
    }

    const source = habitsById.get(relationship.sourceHabitId)
    const target = habitsById.get(relationship.targetHabitId)

    if (!source || !target) {
      items.push({
        category: 'relationships',
        severity: 'error',
        code: 'broken_relationship_reference',
        message: `Relationship ${relationship.id} references missing habit(s).`,
        repairable: true,
      })
    }

    if (
      relationship.relationshipType === 'equivalent' &&
      source &&
      target
    ) {
      const projectNames = new Set(
        OBSOLETE_PROJECT_EQUIVALENT_HABIT_NAMES.map((name) => normalizeAlphaPortfolioName(name))
      )
      if (
        projectNames.has(normalizeAlphaPortfolioName(source.name)) &&
        projectNames.has(normalizeAlphaPortfolioName(target.name))
      ) {
        items.push({
          category: 'relationships',
          severity: 'warning',
          code: 'obsolete_project_equivalent',
          message: `Obsolete equivalent edge between "${source.name}" and "${target.name}" — Project Work uses completion groups.`,
          repairable: true,
        })
      }
    }
  }

  for (const spec of ALPHA_PORTFOLIO_RELATIONSHIPS) {
    const sourceId = habitIdsByName[spec.sourceHabitName]
    const targetId = habitIdsByName[spec.targetHabitName]

    if (!sourceId || !targetId) {
      continue
    }

    const exists = snapshot.relationships.some(
      (relationship) =>
        relationship.sourceHabitId === sourceId &&
        relationship.targetHabitId === targetId &&
        relationship.relationshipType === spec.relationshipType
    )

    if (!exists) {
      items.push({
        category: 'relationships',
        severity: 'warning',
        code: 'missing_alpha_relationship',
        message: `Missing ${spec.relationshipType} relationship: ${spec.sourceHabitName} → ${spec.targetHabitName}.`,
        repairable: true,
      })
    }

    if (spec.mutualEquivalent && spec.relationshipType === 'equivalent') {
      const reverseExists = snapshot.relationships.some(
        (relationship) =>
          relationship.sourceHabitId === targetId &&
          relationship.targetHabitId === sourceId &&
          relationship.relationshipType === 'equivalent'
      )

      if (!reverseExists) {
        items.push({
          category: 'relationships',
          severity: 'warning',
          code: 'missing_mutual_equivalent',
          message: `Missing reverse equivalent: ${spec.targetHabitName} → ${spec.sourceHabitName}.`,
          repairable: true,
        })
      }
    }

    if (
      spec.mutualAlternativeFulfillment &&
      spec.relationshipType === 'alternative_fulfillment'
    ) {
      const reverseExists = snapshot.relationships.some(
        (relationship) =>
          relationship.sourceHabitId === targetId &&
          relationship.targetHabitId === sourceId &&
          relationship.relationshipType === 'alternative_fulfillment'
      )

      if (!reverseExists) {
        items.push({
          category: 'relationships',
          severity: 'warning',
          code: 'missing_mutual_alternative_fulfillment',
          message: `Missing reverse alternative fulfillment: ${spec.targetHabitName} → ${spec.sourceHabitName}.`,
          repairable: true,
        })
      }
    }
  }

  return items
}

function detectCompletionGroupDrift(
  snapshot: PortfolioInspectionSnapshot,
  contract: PortfolioContract
): PortfolioDriftItem[] {
  const items: PortfolioDriftItem[] = []
  const habitIdsByName: Record<string, string> = {}

  for (const habit of snapshot.habits) {
    habitIdsByName[habit.name] = habit.id
    const spec = findAlphaPortfolioHabitSpecByName(habit.name)
    if (spec) {
      habitIdsByName[spec.name] = habit.id
    }
  }

  for (const expected of contract.completionGroups) {
    const goal = snapshot.goals.find(
      (item) =>
        normalizeAlphaPortfolioName(item.title) ===
        normalizeAlphaPortfolioName(expected.goalTitle)
    )

    if (!goal) {
      items.push({
        category: 'completion_groups',
        severity: 'error',
        code: 'missing_goal_for_completion_group',
        message: `Goal "${expected.goalTitle}" is missing for completion group "${expected.name}".`,
        repairable: true,
        goalTitle: expected.goalTitle,
      })
      continue
    }

    const expectedConfigs = resolveAlphaGoalCompletionGroupConfigs(
      expected.goalTitle,
      habitIdsByName
    )
    const expectedGroup = expectedConfigs.find((group) => group.name === expected.name)
    const parsed = parseGoalConfig(goal.config)
    const existing = parsed.completionGroups?.find((group) => group.name === expected.name)

    if (!existing) {
      items.push({
        category: 'completion_groups',
        severity: 'error',
        code: 'missing_completion_group',
        message: `Goal "${expected.goalTitle}" is missing completion group "${expected.name}".`,
        repairable: true,
        goalId: goal.id,
        goalTitle: expected.goalTitle,
      })
      continue
    }

    if (expectedGroup && expectedGroup.memberHabitIds.length !== expected.memberHabitNames.length) {
      items.push({
        category: 'completion_groups',
        severity: 'error',
        code: 'broken_completion_group_member',
        message: `Completion group "${expected.name}" has unresolved member habit references.`,
        repairable: true,
        goalId: goal.id,
        goalTitle: expected.goalTitle,
      })
    }

    if (expectedGroup) {
      const expectedMemberKey = [...expectedGroup.memberHabitIds].sort().join('|')
      const actualMemberKey = [...existing.memberHabitIds].sort().join('|')
      if (expectedMemberKey !== actualMemberKey) {
        items.push({
          category: 'completion_groups',
          severity: 'warning',
          code: 'completion_group_member_mismatch',
          message: `Completion group "${expected.name}" member list does not match Alpha contract.`,
          repairable: true,
          goalId: goal.id,
          goalTitle: expected.goalTitle,
        })
      }
    }
  }

  return items
}

function detectCapacityDrift(
  snapshot: PortfolioInspectionSnapshot,
  contract: PortfolioContract
): PortfolioDriftItem[] {
  const items: PortfolioDriftItem[] = []
  const habitNameSet = new Map(
    snapshot.habits.map((habit) => [normalizeAlphaPortfolioName(habit.name), habit])
  )

  for (const name of [...contract.vacationActiveHabitNames, ...contract.vacationPausedHabitNames]) {
    if (!habitNameSet.has(normalizeAlphaPortfolioName(name))) {
      items.push({
        category: 'capacity',
        severity: 'warning',
        code: 'vacation_habit_unresolved',
        message: `Vacation default habit "${name}" is not present in the portfolio.`,
        repairable: true,
        habitName: name,
      })
    }
  }

  return items
}

function detectLoggingDrift(
  snapshot: PortfolioInspectionSnapshot,
  contract: PortfolioContract
): PortfolioDriftItem[] {
  const items: PortfolioDriftItem[] = []

  for (const expected of contract.habits) {
    const habit = findHabitForExpectedSpec(snapshot.habits, expected)
    if (!habit) {
      continue
    }

    const loggerSource = resolveLoggerSourceForArchetype(habit.activityArchetypeId)
    const expectedSource = resolveLoggerSourceForArchetype(expected.expectedArchetypeId)

    if (loggerSource !== expectedSource) {
      items.push({
        category: 'logging',
        severity: 'error',
        code: 'logger_archetype_incompatible',
        message: `Habit "${habit.name}" logger source "${loggerSource}" incompatible with expected "${expectedSource}".`,
        repairable: true,
        habitId: habit.id,
        habitName: habit.name,
      })
    }

    if (expected.expectedArchetypeId === 'sleep') {
      const metrics = metricsForHabit(snapshot, habit.id)
      if (!metrics.some((metric) => metric.name === 'Sleep Duration (hours)')) {
        items.push({
          category: 'logging',
          severity: 'error',
          code: 'sleep_logger_missing_metric',
          message: `Sleep habit "${habit.name}" cannot log hours without Sleep Duration metric.`,
          repairable: true,
          habitId: habit.id,
          habitName: habit.name,
        })
      }
    }
  }

  return items
}

function detectPresentationDrift(
  snapshot: PortfolioInspectionSnapshot,
  contract: PortfolioContract
): PortfolioDriftItem[] {
  const items: PortfolioDriftItem[] = []

  for (const expected of contract.habits) {
    const habit = findHabitForExpectedSpec(snapshot.habits, expected)
    if (!habit) {
      continue
    }

    const actualRoute = resolveExpectedOverviewRoute({
      archetypeId: habit.activityArchetypeId,
      habitName: habit.name,
    })
    const expectedRoute = resolveOverviewRouteForArchetype(
      expected.expectedArchetypeId,
      expected.specName
    )

    if (actualRoute !== expectedRoute) {
      items.push({
        category: 'presentation',
        severity: 'error',
        code: 'overview_route_mismatch',
        message: `Habit "${habit.name}" routes to "${actualRoute}" overview — expected "${expectedRoute}".`,
        repairable: true,
        habitId: habit.id,
        habitName: habit.name,
      })
    }

    if (habit.activityArchetypeId === 'custom' && expected.expectedArchetypeId === 'sleep') {
      items.push({
        category: 'presentation',
        severity: 'warning',
        code: 'sleep_name_fallback_only',
        message: `Sleep habit "${habit.name}" relies on name fallback — migrate to sleep archetype for full UX.`,
        repairable: true,
        habitId: habit.id,
        habitName: habit.name,
      })
    }

    if (!isTimelineCompatibleArchetype(habit.activityArchetypeId)) {
      items.push({
        category: 'presentation',
        severity: 'warning',
        code: 'timeline_unsupported_archetype',
        message: `Habit "${habit.name}" archetype may not support Recent Activity timeline.`,
        repairable: true,
        habitId: habit.id,
        habitName: habit.name,
      })
    }
  }

  return items
}

export function detectPortfolioDrift(
  snapshot: PortfolioInspectionSnapshot,
  contract: PortfolioContract = buildAlphaPortfolioContract()
): PortfolioDriftItem[] {
  return [
    ...detectArchetypeDrift(snapshot, contract),
    ...detectMetricDrift(snapshot, contract),
    ...detectExpectationDrift(snapshot),
    ...detectRelationshipDrift(snapshot),
    ...detectCompletionGroupDrift(snapshot, contract),
    ...detectCapacityDrift(snapshot, contract),
    ...detectLoggingDrift(snapshot, contract),
    ...detectPresentationDrift(snapshot, contract),
  ]
}
