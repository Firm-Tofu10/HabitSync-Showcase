import { describe, expect, it } from 'vitest'

import { makeSummary } from './goal-dashboard.test-helpers'
import { composeGoalHealthSummary } from './goal-health'
import { presentGoalMemberEvidence } from './goal-health-evidence-presentation'
import type { GoalHabitMemberSummary } from './goal-dashboard'

function makeMember(
  overrides: Partial<GoalHabitMemberSummary> & { habitId: string; habitName: string }
): GoalHabitMemberSummary {
  return {
    isActive: true,
    archetypeConfig: null,
    platformSummary: makeSummary({ habitId: overrides.habitId, habitName: overrides.habitName }),
    healthLabel: 'Healthy',
    overviewHref: `/habit/${overrides.habitId}/overview`,
    latestActivityLabel: 'Yesterday',
    ...overrides,
  }
}

describe('composeGoalHealthSummary', () => {
  it('derives overall status from existing HabitHealthResult values only', () => {
    const health = composeGoalHealthSummary(
      'goal-1',
      [
        makeMember({ habitId: 'habit-a', habitName: 'Programming' }),
        makeMember({
          habitId: 'habit-b',
          habitName: 'Math',
          platformSummary: makeSummary({
            habitId: 'habit-b',
            habitName: 'Math',
            habitHealth: {
              ...makeSummary().habitHealth,
              habitId: 'habit-b',
              healthState: 'AT_RISK',
              healthScore: 42,
              evidence: {
                evaluatedAt: '2026-07-10',
                components: [],
                inputsSummary: {
                  daysSinceLastPerformed: 21,
                  recoveryPhase: 'stable',
                },
              },
            },
          }),
        }),
      ],
      '2026-07-10T12:00:00.000Z'
    )

    expect(health.overallStatus).toBe('needs_attention')
    expect(health.attentionCount).toBe(1)
    expect(health.healthyCount).toBe(1)
    expect(health.strongestHabits[0]?.habitName).toBe('Programming')
    expect(health.weakestHabits[0]?.habitName).toBe('Math')
  })

  it('classifies inactive habits as dormant and excludes them from evaluated counts', () => {
    const health = composeGoalHealthSummary(
      'goal-1',
      [
        makeMember({ habitId: 'habit-a', habitName: 'Active' }),
        makeMember({
          habitId: 'habit-b',
          habitName: 'Retired',
          isActive: false,
        }),
      ],
      '2026-07-10T12:00:00.000Z'
    )

    expect(health.dormantCount).toBe(1)
    expect(health.contributingHabits).toHaveLength(1)
    expect(health.overallStatus).toBe('strong')
  })

  it('counts recovery-dormant habits as dormant — same classification as row labels', () => {
    const dormantMember = makeMember({
      habitId: 'habit-dormant',
      habitName: 'Climbing',
      platformSummary: makeSummary({
        habitId: 'habit-dormant',
        habitName: 'Climbing',
        habitHealth: {
          ...makeSummary().habitHealth,
          habitId: 'habit-dormant',
          healthState: 'CRITICAL',
          healthScore: 12,
          evidence: {
            evaluatedAt: '2026-07-10',
            components: [],
            inputsSummary: {
              daysSinceLastPerformed: 45,
              recoveryPhase: 'dormant',
            },
          },
        },
      }),
    })

    const health = composeGoalHealthSummary(
      'goal-1',
      [
        makeMember({ habitId: 'habit-a', habitName: 'Active' }),
        dormantMember,
      ],
      '2026-07-10T12:00:00.000Z'
    )

    expect(health.dormantCount).toBe(1)
    expect(health.attentionCount).toBe(0)
    expect(health.healthyCount).toBe(1)
    expect(health.weakestHabits).toHaveLength(0)
    expect(presentGoalMemberEvidence(dormantMember).category).toBe('dormant')
    expect(presentGoalMemberEvidence(dormantMember).label).toBe('Dormant')
  })

  it('returns excellent when all evaluated habits are healthy with strong consistency evidence', () => {
    const health = composeGoalHealthSummary(
      'goal-1',
      [
        makeMember({
          habitId: 'habit-a',
          habitName: 'Programming',
          platformSummary: makeSummary({
            habitHealth: {
              ...makeSummary().habitHealth,
              healthState: 'THRIVING',
              healthScore: 90,
              evidence: {
                evaluatedAt: '2026-07-10',
                components: [],
                inputsSummary: {
                  daysSinceLastPerformed: 1,
                  recoveryPhase: 'stable',
                  completionRate7d: 0.8,
                },
              },
            },
          }),
        }),
        makeMember({
          habitId: 'habit-b',
          habitName: 'Networking',
          platformSummary: makeSummary({
            habitId: 'habit-b',
            habitName: 'Networking',
            habitHealth: {
              ...makeSummary().habitHealth,
              habitId: 'habit-b',
              healthState: 'STABLE',
              healthScore: 78,
              evidence: {
                evaluatedAt: '2026-07-10',
                components: [],
                inputsSummary: {
                  daysSinceLastPerformed: 2,
                  recoveryPhase: 'stable',
                  completionRate7d: 0.7,
                },
              },
            },
          }),
        }),
      ],
      '2026-07-10T12:00:00.000Z'
    )

    expect(health.overallStatus).toBe('excellent')
    expect(health.healthyCount).toBe(2)
    expect(health.evidence.some((item) => item.label === 'Overall status')).toBe(true)
  })

  it('excludes evidence-healthy habits from weakest contributors even when health score is low', () => {
    const health = composeGoalHealthSummary(
      'goal-1',
      [
        makeMember({
          habitId: 'boot',
          habitName: 'Boot.dev',
          platformSummary: makeSummary({
            habitId: 'boot',
            habitName: 'Boot.dev',
            archetypeId: 'learning',
            habitHealth: {
              ...makeSummary().habitHealth,
              habitId: 'boot',
              healthState: 'AT_RISK',
              healthScore: 35,
              referenceDate: '2026-07-12',
            },
            activitySummary: {
              ...makeSummary().activitySummary,
              metrics: [
                {
                  label: 'Goal progress',
                  value: '179%',
                  sublabel: '215 / 120 min',
                  group: 'activity',
                },
              ],
            },
          }),
        }),
        makeMember({
          habitId: 'math',
          habitName: 'Math',
          platformSummary: makeSummary({
            habitId: 'math',
            habitName: 'Math',
            habitHealth: {
              ...makeSummary().habitHealth,
              habitId: 'math',
              healthState: 'AT_RISK',
              healthScore: 42,
              evidence: {
                evaluatedAt: '2026-07-12',
                components: [],
                inputsSummary: {
                  daysSinceLastPerformed: 21,
                  recoveryPhase: 'stable',
                },
              },
            },
          }),
        }),
      ],
      '2026-07-12T12:00:00.000Z',
      { referenceDate: '2026-07-12' }
    )

    expect(health.weakestHabits[0]?.habitName).toBe('Math')
    expect(health.weakestHabits.some((item) => item.habitName === 'Boot.dev')).toBe(false)
    expect(health.strongestHabits.some((item) => item.habitName === 'Boot.dev')).toBe(true)
  })
})
