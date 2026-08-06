import { describe, expect, it } from 'vitest'

import { makeSummary } from './goal-dashboard.test-helpers'
import type { GoalHabitMemberSummary } from './goal-dashboard'
import type { GoalCompletionGroupPresentation } from './goal-completion-groups'
import { resolveGoalMemberEvidence } from './goal-health-expectation-evidence'
import { presentGoalMemberEvidence } from './goal-health-evidence-presentation'

function makeMember(
  overrides: Partial<GoalHabitMemberSummary> & { habitId: string; habitName: string }
): GoalHabitMemberSummary {
  return {
    isActive: true,
    archetypeConfig: null,
    platformSummary: makeSummary({
      habitId: overrides.habitId,
      habitName: overrides.habitName,
      archetypeId: 'learning',
    }),
    healthLabel: 'Recovering',
    overviewHref: `/habit/${overrides.habitId}/overview`,
    latestActivityLabel: 'Today',
    ...overrides,
  }
}

function makeProjectWorkGroup(input: {
  satisfiedByHabitId: string
  satisfiedByHabitName: string
  members: Array<{ habitId: string; habitName: string; completedToday: boolean }>
}): GoalCompletionGroupPresentation {
  return {
    id: 'project-work',
    name: 'Project Work',
    rule: 'complete_any_one',
    ruleLabel: 'Complete ANY ONE',
    summaryLabel: 'Complete one project today.',
    members: input.members,
    satisfiedToday: true,
    satisfiedByHabitId: input.satisfiedByHabitId,
    satisfiedByHabitName: input.satisfiedByHabitName,
  }
}

describe('goal-health-expectation-evidence', () => {
  it('shows Boot.dev as healthy when weekly minutes exceed expectation despite AT_RISK health', () => {
    const evidence = presentGoalMemberEvidence(
      makeMember({
        habitId: 'boot',
        habitName: 'Boot.dev',
        platformSummary: makeSummary({
          habitId: 'boot',
          habitName: 'Boot.dev',
          archetypeId: 'learning',
          habitHealth: {
            ...makeSummary().habitHealth,
            healthState: 'AT_RISK',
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
          habitConsistency: {
            ...makeSummary().habitConsistency,
            lastActiveDate: '2026-07-12',
            activeDaysThisWeek: 5,
          },
        }),
      }),
      { referenceDate: '2026-07-12' }
    )

    expect(evidence.category).toBe('healthy')
    expect(evidence.label).toBe('Healthy')
    expect(evidence.detailLine).toContain('exceeded its weekly expectation')
  })

  it('shows SQL Practice as not due yet early in the week with zero progress', () => {
    const evidence = presentGoalMemberEvidence(
      makeMember({
        habitId: 'sql',
        habitName: 'SQL Practice',
        platformSummary: makeSummary({
          habitId: 'sql',
          habitName: 'SQL Practice',
          archetypeId: 'learning',
          habitHealth: {
            ...makeSummary().habitHealth,
            healthState: 'AT_RISK',
            referenceDate: '2026-07-07',
          },
          activitySummary: {
            ...makeSummary().activitySummary,
            weekCount: 0,
          },
          habitConsistency: {
            ...makeSummary().habitConsistency,
            activeDaysThisWeek: 0,
          },
        }),
      }),
      { referenceDate: '2026-07-07' }
    )

    expect(evidence.category).toBe('not_due_yet')
    expect(evidence.label).toBe('Not Due')
  })

  it('neutralizes inactive completion group members satisfied through another project', () => {
    const group = makeProjectWorkGroup({
      satisfiedByHabitId: 'habitsync',
      satisfiedByHabitName: 'HabitSync Development',
      members: [
        { habitId: 'habitsync', habitName: 'HabitSync Development', completedToday: true },
        { habitId: 'trader', habitName: 'TraderForge', completedToday: false },
        { habitId: 'keypass', habitName: 'KeyPass', completedToday: false },
      ],
    })

    const traderEvidence = resolveGoalMemberEvidence(
      makeMember({
        habitId: 'trader',
        habitName: 'TraderForge',
        latestActivityLabel: null,
        platformSummary: makeSummary({
          habitId: 'trader',
          habitName: 'TraderForge',
          archetypeId: 'learning',
          habitHealth: {
            ...makeSummary().habitHealth,
            healthState: 'AT_RISK',
          },
          habitConsistency: {
            ...makeSummary().habitConsistency,
            activeDaysThisWeek: 0,
            lastActiveDate: null,
          },
        }),
      }),
      { referenceDate: '2026-07-12', completionGroups: [group] }
    )

    expect(traderEvidence.category).toBe('neutral')
    expect(traderEvidence.detailLine).toContain('HabitSync Development')
  })

  it('recognizes weekly session expectations from active study days', () => {
    const evidence = presentGoalMemberEvidence(
      makeMember({
        habitId: 'habitsync',
        habitName: 'HabitSync Development',
        archetypeConfig: {
          habitExpectation: {
            frequency: 'weekly',
            targetCount: 5,
            deliberatePractice: true,
            priority: 'high',
          },
        },
        platformSummary: makeSummary({
          habitId: 'habitsync',
          habitName: 'HabitSync Development',
          archetypeId: 'learning',
          habitHealth: {
            ...makeSummary().habitHealth,
            healthState: 'DECLINING',
          },
          habitConsistency: {
            ...makeSummary().habitConsistency,
            activeDaysThisWeek: 6,
            lastActiveDate: '2026-07-12',
          },
        }),
      }),
      { referenceDate: '2026-07-12' }
    )

    expect(evidence.category).toBe('healthy')
    expect(evidence.detailLine).toContain("Met this week's expectation")
  })
})
