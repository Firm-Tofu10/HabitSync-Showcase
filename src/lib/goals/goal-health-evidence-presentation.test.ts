import { describe, expect, it } from 'vitest'

import { makeSummary } from './goal-dashboard.test-helpers'
import type { GoalHabitMemberSummary } from './goal-dashboard'
import {
  composeGoalHealthStoryLines,
  presentGoalMemberEvidence,
} from './goal-health-evidence-presentation'

function makeMember(
  overrides: Partial<GoalHabitMemberSummary> & { habitId: string; habitName: string }
): GoalHabitMemberSummary {
  return {
    isActive: true,
    archetypeConfig: null,
    platformSummary: makeSummary({ habitId: overrides.habitId, habitName: overrides.habitName }),
    healthLabel: 'Healthy',
    overviewHref: `/habit/${overrides.habitId}/overview`,
    latestActivityLabel: 'Today',
    ...overrides,
  }
}

describe('goal-health-evidence-presentation', () => {
  it('composes positive and neutral story lines from expectation evidence', () => {
    const lines = composeGoalHealthStoryLines(
      [
        makeMember({
          habitId: 'boot',
          habitName: 'Boot.dev',
          platformSummary: makeSummary({
            habitId: 'boot',
            habitName: 'Boot.dev',
            archetypeId: 'learning',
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
          habitId: 'trader',
          habitName: 'TraderForge',
          latestActivityLabel: null,
          platformSummary: null,
        }),
      ],
      { referenceDate: '2026-07-12' }
    )

    expect(lines.some((line) => line.text.includes('exceeded its weekly expectation'))).toBe(true)
    expect(lines.some((line) => line.text.includes('still building history'))).toBe(true)
  })

  it('describes weekly expectation progress without inventing attention', () => {
    const evidence = presentGoalMemberEvidence(
      makeMember({
        habitId: 'sql',
        habitName: 'SQL Practice',
        latestActivityLabel: 'Yesterday',
        platformSummary: makeSummary({
          habitId: 'sql',
          habitName: 'SQL Practice',
          archetypeId: 'learning',
          activitySummary: {
            ...makeSummary().activitySummary,
            weekCount: 1,
          },
          habitConsistency: {
            ...makeSummary().habitConsistency,
            activeDaysThisWeek: 1,
          },
        }),
      }),
      { referenceDate: '2026-07-10' }
    )

    expect(evidence.category).toBe('healthy')
    expect(evidence.detailLine).toContain('1 of 2 planned weekly sessions')
  })

  it('assigns stable habitId keys even when story text matches', () => {
    const sharedHealthEvidence = {
      evaluatedAt: '2026-07-12',
      components: [],
      inputsSummary: {
        daysSinceLastPerformed: 0,
        recoveryPhase: 'stable',
        completionRate7d: 0.8,
      },
    }

    const lines = composeGoalHealthStoryLines(
      [
        makeMember({
          habitId: 'reading',
          habitName: 'Reading / Audiobooks',
          platformSummary: makeSummary({
            habitId: 'reading',
            habitName: 'Reading / Audiobooks',
            habitHealth: {
              ...makeSummary().habitHealth,
              evidence: sharedHealthEvidence,
            },
          }),
        }),
        makeMember({
          habitId: 'sleep',
          habitName: 'Sleep',
          platformSummary: makeSummary({
            habitId: 'sleep',
            habitName: 'Sleep',
            habitHealth: {
              ...makeSummary().habitHealth,
              evidence: sharedHealthEvidence,
            },
          }),
        }),
      ],
      { referenceDate: '2026-07-12' }
    )

    const habitIds = lines.map((line) => line.habitId)
    expect(new Set(habitIds).size).toBe(habitIds.length)
    expect(lines.every((line) => line.habitId.length > 0)).toBe(true)
  })

  it('classifies retired and genuine prolonged inactivity', () => {
    const retired = presentGoalMemberEvidence(
      makeMember({
        habitId: 'gym',
        habitName: 'Gym',
        isActive: false,
      })
    )

    const attention = presentGoalMemberEvidence(
      makeMember({
        habitId: 'sleep',
        habitName: 'Sleep',
        platformSummary: makeSummary({
          habitId: 'sleep',
          habitName: 'Sleep',
          habitHealth: {
            ...makeSummary().habitHealth,
            healthState: 'CRITICAL',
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
      })
    )

    expect(retired.category).toBe('retired')
    expect(attention.category).toBe('needs_attention')
    expect(attention.detailLine).toContain('21 days')
  })

  it('classifies recovery-dormant habits as Dormant (not Needs attention)', () => {
    const evidence = presentGoalMemberEvidence(
      makeMember({
        habitId: 'climb',
        habitName: 'Climbing',
        platformSummary: makeSummary({
          habitId: 'climb',
          habitName: 'Climbing',
          habitHealth: {
            ...makeSummary().habitHealth,
            healthState: 'CRITICAL',
            evidence: {
              evaluatedAt: '2026-07-12',
              components: [],
              inputsSummary: {
                daysSinceLastPerformed: 40,
                recoveryPhase: 'dormant',
              },
            },
          },
        }),
      }),
      { referenceDate: '2026-07-12' }
    )

    expect(evidence.category).toBe('dormant')
    expect(evidence.label).toBe('Dormant')
  })
})
