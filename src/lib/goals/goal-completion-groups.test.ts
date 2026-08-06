import { describe, expect, it } from 'vitest'

import { makeSummary } from '@/lib/goals/goal-dashboard.test-helpers'

import {
  composeGoalCompletionGroupsPresentation,
  mergeGoalCompletionGroupsIntoConfig,
  parseGoalConfig,
  readGoalCompletionGroupsFromGoal,
} from './goal-completion-groups'
import type { GoalHabitMemberSummary } from './goal-dashboard'
import type { Goal } from './types'

function makeGoal(overrides: Partial<Goal> = {}): Goal {
  return {
    id: 'goal-cyber',
    userId: 'user-1',
    title: 'Cybersecurity Career',
    description: 'Become employable',
    status: 'active',
    createdAt: '2026-07-01T00:00:00.000Z',
    completedAt: null,
    archivedAt: null,
    displayOrder: 0,
    config: {},
    ...overrides,
  }
}

function makeMember(
  habitId: string,
  habitName: string,
  loggedToday: boolean
): GoalHabitMemberSummary {
  return {
    habitId,
    habitName,
    isActive: true,
    archetypeConfig: null,
    platformSummary: makeSummary({
      habitId,
      habitName,
      habitConsistency: {
        lastActiveDate: loggedToday ? '2026-07-12' : '2026-07-10',
      } as never,
    }),
    healthLabel: 'Healthy',
    overviewHref: `/habit/${habitId}`,
    latestActivityLabel: loggedToday ? 'Today' : '2 days ago',
  }
}

describe('goal completion groups', () => {
  it('parses completion group config from goal json', () => {
    const config = parseGoalConfig({
      completionGroups: [
        {
          id: 'project-work',
          name: 'Project Work',
          rule: 'complete_any_one',
          memberHabitIds: ['habit-a', 'habit-b'],
        },
      ],
    })

    expect(config.completionGroups).toHaveLength(1)
    expect(config.completionGroups?.[0]?.memberHabitIds).toEqual(['habit-a', 'habit-b'])
  })

  it('falls back to alpha defaults when goal config is empty', () => {
    const groups = readGoalCompletionGroupsFromGoal(makeGoal())
    expect(groups).toHaveLength(1)
    expect(groups[0]?.name).toBe('Project Work')
  })

  it('satisfies complete_any_one when one member logged today without faking others', () => {
    const goal = makeGoal({
      config: mergeGoalCompletionGroupsIntoConfig({}, [
        {
          id: 'project-work',
          name: 'Project Work',
          rule: 'complete_any_one',
          memberHabitIds: ['habit-sync', 'trader-forge', 'keypass'],
        },
      ]),
    })

    const members = [
      makeMember('habit-sync', 'HabitSync Development', false),
      makeMember('trader-forge', 'TraderForge', true),
      makeMember('keypass', 'KeyPass', false),
    ]

    const groups = composeGoalCompletionGroupsPresentation({
      goal,
      members,
      referenceDate: '2026-07-12',
    })

    expect(groups).toHaveLength(1)
    expect(groups[0]?.satisfiedToday).toBe(true)
    expect(groups[0]?.satisfiedByHabitName).toBe('TraderForge')
    expect(groups[0]?.members.find((member) => member.habitName === 'HabitSync Development')?.completedToday).toBe(
      false
    )
    expect(groups[0]?.members.find((member) => member.habitName === 'TraderForge')?.completedToday).toBe(true)
  })

  it('preserves member order from config', () => {
    const goal = makeGoal({
      config: mergeGoalCompletionGroupsIntoConfig({}, [
        {
          id: 'project-work',
          name: 'Project Work',
          rule: 'complete_any_one',
          memberHabitIds: ['habit-sync', 'trader-forge', 'keypass'],
        },
      ]),
    })

    const groups = composeGoalCompletionGroupsPresentation({
      goal,
      members: [
        makeMember('keypass', 'KeyPass', false),
        makeMember('trader-forge', 'TraderForge', false),
        makeMember('habit-sync', 'HabitSync Development', false),
      ],
      referenceDate: '2026-07-12',
    })

    expect(groups[0]?.members.map((member) => member.habitName)).toEqual([
      'HabitSync Development',
      'TraderForge',
      'KeyPass',
    ])
  })

  it('chooses the first completed member in configured order', () => {
    const goal = makeGoal({
      config: mergeGoalCompletionGroupsIntoConfig({}, [
        {
          id: 'project-work',
          name: 'Project Work',
          rule: 'complete_any_one',
          memberHabitIds: ['habit-sync', 'trader-forge', 'keypass'],
        },
      ]),
    })

    const groups = composeGoalCompletionGroupsPresentation({
      goal,
      members: [
        makeMember('habit-sync', 'HabitSync Development', true),
        makeMember('trader-forge', 'TraderForge', true),
        makeMember('keypass', 'KeyPass', false),
      ],
      referenceDate: '2026-07-12',
    })

    expect(groups[0]?.satisfiedByHabitName).toBe('HabitSync Development')
  })

  it('satisfies complete_any_one when weekly expectation is met without a log today', () => {
    const goal = makeGoal({
      config: mergeGoalCompletionGroupsIntoConfig({}, [
        {
          id: 'project-work',
          name: 'Project Work',
          rule: 'complete_any_one',
          memberHabitIds: ['habit-sync', 'trader-forge', 'keypass'],
        },
      ]),
    })

    const habitsyncSummary = makeSummary({
      habitId: 'habit-sync',
      habitName: 'HabitSync Development',
      habitConsistency: {
        lastActiveDate: '2026-07-10',
      } as never,
      habitHealth: {
        ...makeSummary().habitHealth,
        expectationEvaluation: {
          state: 'satisfied',
          baselineScore: 78,
          progressCount: 120,
          targetCount: 120,
          remainingPossible: 2,
          progressLabel: '120 / 120 min',
          suppressDailyRecencyPenalty: true,
          suppressLegacyAttention: true,
          useWeeklyCadence: true,
        },
      },
    })

    const members: GoalHabitMemberSummary[] = [
      {
        habitId: 'habit-sync',
        habitName: 'HabitSync Development',
        isActive: true,
        archetypeConfig: null,
        platformSummary: habitsyncSummary,
        healthLabel: 'Healthy',
        overviewHref: '/habit/habit-sync',
        latestActivityLabel: '2 days ago',
      },
      makeMember('trader-forge', 'TraderForge', false),
      makeMember('keypass', 'KeyPass', false),
    ]

    const groups = composeGoalCompletionGroupsPresentation({
      goal,
      members,
      referenceDate: '2026-07-12',
    })

    expect(groups[0]?.satisfiedToday).toBe(true)
    expect(groups[0]?.satisfiedByHabitName).toBe('HabitSync Development')
    expect(groups[0]?.members.find((member) => member.habitName === 'TraderForge')?.completedToday).toBe(
      false
    )
  })
})
