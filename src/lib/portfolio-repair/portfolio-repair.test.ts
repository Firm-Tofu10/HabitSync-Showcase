import { describe, expect, it } from 'vitest'

import { buildAlphaPortfolioContract } from './contract'
import { detectPortfolioDrift } from './detect'
import {
  resolveExpectedOverviewRoute,
  resolveLoggerSourceForArchetype,
} from './presentation-checks'
import { buildCategoryHealth, resolveOverallStatus } from './report'
import type { PortfolioInspectionSnapshot } from './types'

function baseSnapshot(overrides: Partial<PortfolioInspectionSnapshot> = {}): PortfolioInspectionSnapshot {
  return {
    userId: 'user-1',
    inspectedAt: '2026-07-12',
    habits: [],
    metrics: [],
    goals: [],
    goalHabitAssociations: [],
    relationships: [],
    ...overrides,
  }
}

describe('portfolio-repair detect', () => {
  const contract = buildAlphaPortfolioContract()

  it('reports healthy portfolio when Sleep habit matches contract', () => {
    const snapshot = baseSnapshot({
      habits: [
        {
          id: 'sleep-1',
          name: 'Sleep',
          activityArchetypeId: 'sleep',
          archetypeConfig: {
            habitExpectation: {
              frequency: 'daily',
              targetCount: 1,
              deliberatePractice: false,
              priority: 'maintenance',
            },
            portfolioCadence: { preset: 'daily' },
          },
          isActive: true,
        },
      ],
      metrics: [
        {
          id: 'm1',
          habitId: 'sleep-1',
          name: 'Sleep Duration (hours)',
          unit: 'hours',
        },
        {
          id: 'm2',
          habitId: 'sleep-1',
          name: 'Nightly Goal (hours)',
          unit: 'hours',
        },
      ],
    })

    const drift = detectPortfolioDrift(snapshot, contract)
    const sleepDrift = drift.filter((item) => item.habitName === 'Sleep')
    expect(sleepDrift.some((item) => item.code === 'incorrect_archetype')).toBe(false)
    expect(sleepDrift.some((item) => item.code === 'missing_canonical_metric')).toBe(false)
  })

  it('detects Sleep on custom archetype with missing hours metric', () => {
    const snapshot = baseSnapshot({
      habits: [
        {
          id: 'sleep-1',
          name: 'Sleep',
          activityArchetypeId: 'custom',
          archetypeConfig: {
            habitExpectation: {
              frequency: 'daily',
              targetCount: 1,
              deliberatePractice: false,
              priority: 'maintenance',
            },
          },
          isActive: true,
        },
      ],
      metrics: [
        {
          id: 'm1',
          habitId: 'sleep-1',
          name: 'Progress',
          unit: 'points',
        },
      ],
    })

    const drift = detectPortfolioDrift(snapshot, contract)
    expect(drift.some((item) => item.code === 'incorrect_archetype')).toBe(true)
    expect(drift.some((item) => item.code === 'missing_canonical_metric')).toBe(true)
    expect(drift.some((item) => item.code === 'legacy_metric_retirable')).toBe(true)
    expect(drift.some((item) => item.code === 'sleep_logger_missing_metric')).toBe(true)
  })

  it('detects legacy Boot.dev expectation', () => {
    const snapshot = baseSnapshot({
      habits: [
        {
          id: 'boot-1',
          name: 'Boot.dev',
          activityArchetypeId: 'learning',
          archetypeConfig: {
            habitExpectation: {
              frequency: 'daily',
              targetCount: 1,
              deliberatePractice: true,
              priority: 'high',
            },
            portfolioCadence: { preset: 'daily' },
          },
          isActive: true,
        },
      ],
    })

    const drift = detectPortfolioDrift(snapshot, contract)
    expect(drift.some((item) => item.code === 'legacy_bootdev_expectation')).toBe(true)
  })

  it('detects obsolete project equivalent relationships', () => {
    const snapshot = baseSnapshot({
      habits: [
        {
          id: 'h1',
          name: 'HabitSync Development',
          activityArchetypeId: 'learning',
          archetypeConfig: {},
          isActive: true,
        },
        {
          id: 'h2',
          name: 'TraderForge',
          activityArchetypeId: 'learning',
          archetypeConfig: {},
          isActive: true,
        },
      ],
      relationships: [
        {
          id: 'rel-1',
          userId: 'user-1',
          sourceHabitId: 'h1',
          targetHabitId: 'h2',
          relationshipType: 'equivalent',
          createdAt: '2026-07-01T00:00:00Z',
        },
      ],
    })

    const drift = detectPortfolioDrift(snapshot, contract)
    expect(drift.some((item) => item.code === 'obsolete_project_equivalent')).toBe(true)
  })

  it('detects missing completion group on Cybersecurity goal', () => {
    const snapshot = baseSnapshot({
      habits: [
        {
          id: 'h1',
          name: 'HabitSync Development',
          activityArchetypeId: 'learning',
          archetypeConfig: {},
          isActive: true,
        },
        {
          id: 'h2',
          name: 'TraderForge',
          activityArchetypeId: 'learning',
          archetypeConfig: {},
          isActive: true,
        },
        {
          id: 'h3',
          name: 'KeyPass',
          activityArchetypeId: 'learning',
          archetypeConfig: {},
          isActive: true,
        },
      ],
      goals: [
        {
          id: 'goal-1',
          title: 'Cybersecurity Career',
          config: {},
          displayOrder: 0,
        },
      ],
    })

    const drift = detectPortfolioDrift(snapshot, contract)
    expect(drift.some((item) => item.code === 'missing_completion_group')).toBe(true)
  })
})

describe('portfolio-repair presentation checks', () => {
  it('routes Sleep by name fallback when archetype lags', () => {
    expect(
      resolveExpectedOverviewRoute({ archetypeId: 'custom', habitName: 'Sleep' })
    ).toBe('sleep')
  })

  it('maps sleep archetype to sleep logger source', () => {
    expect(resolveLoggerSourceForArchetype('sleep')).toBe('sleep')
    expect(resolveLoggerSourceForArchetype('custom')).toBe('custom_checkoff')
  })
})

describe('portfolio-repair report', () => {
  it('marks all categories healthy when no drift', () => {
    const health = buildCategoryHealth([])
    expect(health.every((item) => item.status === 'healthy')).toBe(true)
  })

  it('resolves healthy overall status when drift after is empty', () => {
    expect(
      resolveOverallStatus({
        mode: 'write',
        driftBefore: [{ category: 'metrics', severity: 'error', code: 'x', message: 'm', repairable: true }],
        driftAfter: [],
        repairsApplied: true,
      })
    ).toBe('healthy')
  })

  it('resolves repairs_applied when drift reduced and remainder repairable', () => {
    expect(
      resolveOverallStatus({
        mode: 'write',
        driftBefore: [
          { category: 'metrics', severity: 'error', code: 'a', message: 'm', repairable: true },
          { category: 'metrics', severity: 'error', code: 'b', message: 'm', repairable: true },
        ],
        driftAfter: [
          { category: 'metrics', severity: 'warning', code: 'legacy', message: 'm', repairable: true },
        ],
        repairsApplied: true,
      })
    ).toBe('repairs_applied')
  })
})
