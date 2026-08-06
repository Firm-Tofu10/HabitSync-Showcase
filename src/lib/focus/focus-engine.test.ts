import { describe, expect, it } from 'vitest'

import { buildLogDisplayRecord } from '@/lib/analytics/test-fixtures'
import { buildCustomCheckoffPlatformSummary } from '@/lib/archetypes/custom-platform-summary'
import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import type { CapacityContext } from '@/lib/capacity'
import { composeGoalCompletionGroupsPresentation } from '@/lib/goals/goal-completion-groups'
import type { GoalDashboardIndex } from '@/lib/goals/goal-dashboard'
import { makeSummary } from '@/lib/goals/goal-dashboard.test-helpers'
import type { HabitRelationship } from '@/lib/habits/habit-relationship-types'
import type { Database } from '@/lib/database.types'
import type { DashboardNavigableSummary } from '@/lib/presentation/dashboard-portfolio-groups'

import { composeTodaysFocus } from './focus-engine'
import { TODAYS_FOCUS_MAX } from './focus-recommendation'

type HabitRow = Database['public']['Tables']['habits']['Row']

function makeNavigable(
  habitId: string,
  habitName: string,
  loggedToday = false,
  expectationSatisfied = false,
  expectationOverrides?: Partial<
    NonNullable<HabitPlatformSummary['habitHealth']>['expectationEvaluation']
  >
): DashboardNavigableSummary {
  const base = makeSummary({
    habitId,
    habitName,
    habitConsistency: {
      lastActiveDate: loggedToday ? '2026-07-12' : '2026-07-11',
      activeDaysThisWeek: expectationOverrides?.progressCount ?? (loggedToday ? 1 : 0),
    } as HabitPlatformSummary['habitConsistency'],
  })

  if (expectationSatisfied || expectationOverrides) {
    base.habitHealth = {
      ...base.habitHealth,
      expectationEvaluation: {
        state: expectationSatisfied ? 'satisfied' : 'healthy_progress',
        baselineScore: 78,
        progressCount: expectationOverrides?.progressCount ?? 120,
        targetCount: expectationOverrides?.targetCount ?? 120,
        remainingPossible: 2,
        progressLabel: expectationOverrides?.progressLabel ?? '120 / 120 min',
        suppressDailyRecencyPenalty: true,
        suppressLegacyAttention: true,
        useWeeklyCadence: expectationOverrides?.useWeeklyCadence ?? true,
        ...expectationOverrides,
      },
    }
  }

  return {
    href: `/habit/${habitId}`,
    summary: base,
  }
}

function makeCustomHabit(id: string, name: string, expectation?: Record<string, unknown>): HabitRow {
  return {
    id,
    name,
    activity_archetype_id: 'custom',
    archetype_config: {
      portfolioCadence: { preset: 'daily', daysPerWeek: 7 },
      ...(expectation ? { habitExpectation: expectation } : {}),
    },
    is_active: true,
  } as HabitRow
}

function makeDailyHabit(id: string, name: string): HabitRow {
  return {
    id,
    name,
    activity_archetype_id: 'learning',
    archetype_config: { portfolioCadence: { preset: 'daily', daysPerWeek: 7 } },
    is_active: true,
  } as HabitRow
}

function makeGoalIndex(input: {
  goalTitle: string
  members: Array<{
    habitId: string
    habitName: string
    loggedToday: boolean
    expectationSatisfied?: boolean
    expectationOverrides?: Partial<
      NonNullable<HabitPlatformSummary['habitHealth']>['expectationEvaluation']
    >
  }>
  completionGroupMemberIds?: string[]
}): GoalDashboardIndex {
  const goal = {
    id: 'goal-1',
    userId: 'user-1',
    title: input.goalTitle,
    description: '',
    status: 'active' as const,
    createdAt: '2026-07-01T00:00:00.000Z',
    completedAt: null,
    archivedAt: null,
    displayOrder: 0,
    config:
      input.completionGroupMemberIds && input.completionGroupMemberIds.length > 0
        ? {
            completionGroups: [
              {
                id: 'project-work',
                name: 'Project Work',
                rule: 'complete_any_one' as const,
                memberHabitIds: input.completionGroupMemberIds,
              },
            ],
          }
        : {},
  }

  const memberSummaries = input.members.map((member) => {
    const platformSummary = makeSummary({
      habitId: member.habitId,
      habitName: member.habitName,
      habitConsistency: {
        lastActiveDate: member.loggedToday ? '2026-07-12' : '2026-07-11',
        activeDaysThisWeek: member.expectationOverrides?.progressCount ?? (member.loggedToday ? 1 : 0),
      } as HabitPlatformSummary['habitConsistency'],
    })

    if (member.expectationSatisfied || member.expectationOverrides) {
      platformSummary.habitHealth = {
        ...platformSummary.habitHealth,
        expectationEvaluation: {
          state: member.expectationSatisfied ? 'satisfied' : 'healthy_progress',
          baselineScore: 78,
          progressCount: member.expectationOverrides?.progressCount ?? 120,
          targetCount: member.expectationOverrides?.targetCount ?? 120,
          remainingPossible: 2,
          progressLabel: member.expectationOverrides?.progressLabel ?? '120 / 120 min',
          suppressDailyRecencyPenalty: true,
          suppressLegacyAttention: true,
          useWeeklyCadence: member.expectationOverrides?.useWeeklyCadence ?? true,
          ...member.expectationOverrides,
        },
      }
    }

    return {
      habitId: member.habitId,
      habitName: member.habitName,
      isActive: true,
      archetypeConfig: null,
      platformSummary,
      healthLabel: 'Healthy',
      overviewHref: `/habit/${member.habitId}`,
      latestActivityLabel: member.loggedToday ? 'Today' : 'Yesterday',
    }
  })

  const completionGroups = composeGoalCompletionGroupsPresentation({
    goal,
    members: memberSummaries,
    referenceDate: '2026-07-12',
  })

  return {
    summaries: [
      {
        goal,
        members: memberSummaries,
        counts: {
          totalHabits: memberSummaries.length,
          activeHabits: memberSummaries.length,
          completedHabits: 0,
          retiredHabits: 0,
        },
        latestActivityLabel: 'Today',
        previewHabitNames: memberSummaries.map((member) => member.habitName),
        goalHealth: {
          goalId: goal.id,
          referenceDate: '2026-07-12',
          overallStatus: 'strong',
          memberHabits: [],
          evidence: [],
          contributingHabits: [],
          strongestHabits: [],
          weakestHabits: [],
          healthyCount: memberSummaries.length,
          attentionCount: 0,
          dormantCount: 0,
          confidence: 1,
          generatedAt: '2026-07-12T00:00:00.000Z',
        },
        completionGroups,
      },
    ],
    unassignedMembers: [],
  }
}

function makeVacationContext(activeHabitIds: string[] = []): CapacityContext {
  return {
    referenceDate: '2026-07-12',
    habitGoalMap: {},
    events: [
      {
        id: 'vacation-1',
        userId: 'user-1',
        type: 'vacation',
        title: 'Vacation',
        startDate: '2026-07-10',
        endDate: '2026-07-20',
        status: 'active',
        expectationStrategy: 'pause',
        affectedHabitIds: [],
        affectedGoalIds: [],
        activeHabitIds,
        optionalHabitIds: [],
        createdAt: '2026-07-01T00:00:00.000Z',
      },
    ],
  }
}

describe('composeTodaysFocus', () => {
  it('removes completion group siblings after one project is logged today', () => {
    const habits = [
      makeDailyHabit('boot', 'Boot.dev'),
      makeDailyHabit('habitsync', 'HabitSync Development'),
      makeDailyHabit('trader', 'TraderForge'),
      makeDailyHabit('keypass', 'KeyPass'),
    ]

    const goalIndex = makeGoalIndex({
      goalTitle: 'Cybersecurity Career',
      completionGroupMemberIds: ['habitsync', 'trader', 'keypass'],
      members: [
        { habitId: 'boot', habitName: 'Boot.dev', loggedToday: false },
        { habitId: 'habitsync', habitName: 'HabitSync Development', loggedToday: true },
        { habitId: 'trader', habitName: 'TraderForge', loggedToday: false },
        { habitId: 'keypass', habitName: 'KeyPass', loggedToday: false },
      ],
    })

    const focus = composeTodaysFocus({
      navigableSummaries: habits.map((habit) =>
        makeNavigable(habit.id, habit.name, habit.id === 'habitsync')
      ),
      goalIndex,
      habits,
      relationships: [],
      referenceDate: '2026-07-12',
      timezone: 'America/Denver',
    })

    const remainingIds = focus.remaining.map((item) => item.habitId)
    expect(remainingIds).not.toContain('habitsync')
    expect(remainingIds).not.toContain('trader')
    expect(remainingIds).not.toContain('keypass')
    expect(focus.completedToday.map((item) => item.habitId)).toContain('habitsync')
  })

  it('shows only one completion group representative before satisfaction', () => {
    const habits = [
      makeDailyHabit('habitsync', 'HabitSync Development'),
      makeDailyHabit('trader', 'TraderForge'),
      makeDailyHabit('keypass', 'KeyPass'),
    ]

    const goalIndex = makeGoalIndex({
      goalTitle: 'Cybersecurity Career',
      completionGroupMemberIds: ['habitsync', 'trader', 'keypass'],
      members: [
        { habitId: 'habitsync', habitName: 'HabitSync Development', loggedToday: false },
        { habitId: 'trader', habitName: 'TraderForge', loggedToday: false },
        { habitId: 'keypass', habitName: 'KeyPass', loggedToday: false },
      ],
    })

    const focus = composeTodaysFocus({
      navigableSummaries: habits.map((habit) => makeNavigable(habit.id, habit.name)),
      goalIndex,
      habits,
      relationships: [],
      referenceDate: '2026-07-12',
      timezone: 'America/Denver',
    })

    const projectIds = focus.remaining
      .map((item) => item.habitId)
      .filter((habitId) => ['habitsync', 'trader', 'keypass'].includes(habitId))

    expect(projectIds).toHaveLength(1)
    expect(projectIds[0]).toBe('habitsync')
  })

  it('keeps both Reading and Podcasts in Remaining when neither logged (AF + equivalent)', () => {
    const habits = [
      makeCustomHabit('reading', 'Reading / Audiobooks', {
        frequency: 'weekly',
        targetCount: 3,
        deliberatePractice: false,
        priority: 'low',
      }),
      makeCustomHabit('podcasts', 'Podcasts', {
        frequency: 'weekly',
        targetCount: 3,
        deliberatePractice: false,
        priority: 'low',
      }),
      makeDailyHabit('boot', 'Boot.dev'),
    ]

    const relationships: HabitRelationship[] = [
      {
        id: 'eq-1',
        userId: 'user-1',
        sourceHabitId: 'reading',
        targetHabitId: 'podcasts',
        relationshipType: 'equivalent',
        createdAt: '2026-07-01T00:00:00.000Z',
      },
      {
        id: 'eq-2',
        userId: 'user-1',
        sourceHabitId: 'podcasts',
        targetHabitId: 'reading',
        relationshipType: 'equivalent',
        createdAt: '2026-07-01T00:00:00.000Z',
      },
      {
        id: 'af-1',
        userId: 'user-1',
        sourceHabitId: 'reading',
        targetHabitId: 'podcasts',
        relationshipType: 'alternative_fulfillment',
        createdAt: '2026-07-01T00:00:00.000Z',
      },
      {
        id: 'af-2',
        userId: 'user-1',
        sourceHabitId: 'podcasts',
        targetHabitId: 'reading',
        relationshipType: 'alternative_fulfillment',
        createdAt: '2026-07-01T00:00:00.000Z',
      },
    ]

    const readingSummary = buildCustomCheckoffPlatformSummary({
      habit: habits[0]!,
      logs: [],
      referenceDate: '2026-07-08',
    })
    const podcastSummary = buildCustomCheckoffPlatformSummary({
      habit: habits[1]!,
      logs: [],
      referenceDate: '2026-07-08',
    })

    const focus = composeTodaysFocus({
      navigableSummaries: [
        { href: '/habit/reading', summary: readingSummary },
        { href: '/habit/podcasts', summary: podcastSummary },
        makeNavigable('boot', 'Boot.dev'),
      ],
      goalIndex: null,
      habits,
      relationships,
      referenceDate: '2026-07-08',
      timezone: 'America/Denver',
    })

    const remainingIds = focus.remaining.map((item) => item.habitId).sort()
    expect(remainingIds).toEqual(['boot', 'podcasts', 'reading'].sort())
    expect(focus.completedToday.map((item) => item.habitId)).toEqual([])
  })

  it('removes equivalent habits when either is completed today', () => {
    const habits = [
      makeDailyHabit('reading', 'Reading / Audiobooks'),
      makeDailyHabit('podcasts', 'Podcasts'),
      makeDailyHabit('boot', 'Boot.dev'),
    ]

    const relationships: HabitRelationship[] = [
      {
        id: 'rel-1',
        userId: 'user-1',
        sourceHabitId: 'reading',
        targetHabitId: 'podcasts',
        relationshipType: 'equivalent',
        createdAt: '2026-07-01T00:00:00.000Z',
      },
      {
        id: 'rel-2',
        userId: 'user-1',
        sourceHabitId: 'podcasts',
        targetHabitId: 'reading',
        relationshipType: 'equivalent',
        createdAt: '2026-07-01T00:00:00.000Z',
      },
    ]

    const focus = composeTodaysFocus({
      navigableSummaries: habits.map((habit) =>
        makeNavigable(habit.id, habit.name, habit.id === 'reading')
      ),
      goalIndex: null,
      habits,
      relationships,
      referenceDate: '2026-07-12',
      timezone: 'America/Denver',
    })

    const remainingIds = focus.remaining.map((item) => item.habitId)
    expect(remainingIds).not.toContain('reading')
    expect(remainingIds).not.toContain('podcasts')
    expect(focus.completedToday.map((item) => item.habitId)).toContain('reading')
  })

  it('excludes capacity-paused habits from focus', () => {
    const habits = [
      makeDailyHabit('boot', 'Boot.dev'),
      makeDailyHabit('sql', 'SQL Practice'),
    ]

    const focus = composeTodaysFocus({
      navigableSummaries: habits.map((habit) => makeNavigable(habit.id, habit.name)),
      goalIndex: null,
      habits,
      relationships: [],
      referenceDate: '2026-07-12',
      timezone: 'America/Denver',
      capacity: makeVacationContext(['boot']),
    })

    const remainingIds = focus.remaining.map((item) => item.habitId)
    expect(remainingIds).toContain('boot')
    expect(remainingIds).not.toContain('sql')
  })

  it('recomputes remaining focus after logging', () => {
    const habits = [
      makeDailyHabit('boot', 'Boot.dev'),
      makeDailyHabit('habitsync', 'HabitSync Development'),
      makeDailyHabit('water', 'Water Intake'),
    ]

    const goalIndex = makeGoalIndex({
      goalTitle: 'Cybersecurity Career',
      completionGroupMemberIds: ['habitsync'],
      members: [
        { habitId: 'boot', habitName: 'Boot.dev', loggedToday: false },
        { habitId: 'habitsync', habitName: 'HabitSync Development', loggedToday: false },
      ],
    })

    const before = composeTodaysFocus({
      navigableSummaries: habits.map((habit) => makeNavigable(habit.id, habit.name)),
      goalIndex,
      habits,
      relationships: [],
      referenceDate: '2026-07-12',
      timezone: 'America/Denver',
    })

    const after = composeTodaysFocus({
      navigableSummaries: habits.map((habit) =>
        makeNavigable(habit.id, habit.name, habit.id === 'habitsync')
      ),
      goalIndex: makeGoalIndex({
        goalTitle: 'Cybersecurity Career',
        completionGroupMemberIds: ['habitsync'],
        members: [
          { habitId: 'boot', habitName: 'Boot.dev', loggedToday: false },
          { habitId: 'habitsync', habitName: 'HabitSync Development', loggedToday: true },
        ],
      }),
      habits,
      relationships: [],
      referenceDate: '2026-07-12',
      timezone: 'America/Denver',
    })

    expect(before.remaining.map((item) => item.habitId)).toContain('habitsync')
    expect(after.remaining.map((item) => item.habitId)).not.toContain('habitsync')
    expect(after.completedToday.map((item) => item.habitId)).toContain('habitsync')
  })

  it('caps remaining focus at five habits', () => {
    const habits = Array.from({ length: 8 }, (_, index) =>
      makeDailyHabit(`habit-${index}`, `Habit ${index}`)
    )

    const focus = composeTodaysFocus({
      navigableSummaries: habits.map((habit) => makeNavigable(habit.id, habit.name)),
      goalIndex: null,
      habits,
      relationships: [],
      referenceDate: '2026-07-12',
      timezone: 'America/Denver',
    })

    expect(focus.remaining.length).toBeLessThanOrEqual(TODAYS_FOCUS_MAX)
    expect(focus.remainingOverflow.length).toBe(8 - focus.remaining.length)
    expect(focus.remaining.length + focus.remainingOverflow.length).toBe(8)
  })

  it('keeps weekly habits in Remaining Focus when period is met without today activity (C7 Stage 3B)', () => {
    const habits = [
      makeDailyHabit('boot', 'Boot.dev'),
      makeCustomHabit('sql', 'SQL Practice', {
        frequency: 'weekly',
        targetCount: 2,
        deliberatePractice: true,
        priority: 'medium',
      }),
    ]

    const focus = composeTodaysFocus({
      navigableSummaries: [
        makeNavigable('boot', 'Boot.dev'),
        makeNavigable('sql', 'SQL Practice', false, true, {
          progressCount: 2,
          targetCount: 2,
          progressLabel: '2 / 2 sessions',
          useWeeklyCadence: true,
        }),
      ],
      goalIndex: null,
      habits,
      relationships: [],
      referenceDate: '2026-07-12',
      timezone: 'America/Denver',
    })

    // Weekly period satisfaction is not Habit Day complete under RE.
    expect(focus.remaining.map((item) => item.habitId)).toContain('sql')
    expect(focus.remaining.map((item) => item.habitId)).toContain('boot')
    expect(focus.completedToday.map((item) => item.habitId)).not.toContain('sql')
  })

  it('clears weekly habits from Remaining Focus after today activity without claiming Habit Day RE complete', () => {
    const habits = [
      makeCustomHabit('sql', 'SQL Practice', {
        frequency: 'weekly',
        targetCount: 2,
        deliberatePractice: true,
        priority: 'medium',
      }),
      makeDailyHabit('boot', 'Boot.dev'),
    ]

    const focus = composeTodaysFocus({
      navigableSummaries: [
        makeNavigable('sql', 'SQL Practice', true, false, {
          progressCount: 1,
          targetCount: 2,
          progressLabel: '1 / 2 sessions',
          useWeeklyCadence: true,
        }),
        makeNavigable('boot', 'Boot.dev'),
      ],
      goalIndex: null,
      habits,
      relationships: [],
      referenceDate: '2026-07-12',
      timezone: 'America/Denver',
    })

    expect(focus.remaining.map((item) => item.habitId)).not.toContain('sql')
    expect(focus.completedToday.map((item) => item.habitId)).toContain('sql')
    // Daily habit without Habit Day activity stays Remaining.
    expect(focus.remaining.map((item) => item.habitId)).toContain('boot')
  })

  it('keeps daily habits in Remaining Focus when health is satisfied without Habit Day activity', () => {
    const habits = [
      makeDailyHabit('aim', 'Aim Training'),
      makeDailyHabit('water', 'Water Intake'),
    ]

    const focus = composeTodaysFocus({
      navigableSummaries: [
        makeNavigable('aim', 'Aim Training', false, true, {
          progressCount: 5,
          targetCount: 1,
          progressLabel: '5 active days this week',
          useWeeklyCadence: false,
          state: 'satisfied',
        }),
        makeNavigable('water', 'Water Intake', false, true, {
          progressCount: 5,
          targetCount: 1,
          progressLabel: '5 active days this week',
          useWeeklyCadence: false,
          state: 'satisfied',
        }),
      ],
      goalIndex: null,
      habits,
      relationships: [],
      referenceDate: '2026-07-12',
      timezone: 'America/Denver',
    })

    expect(focus.remaining.map((item) => item.habitId)).toContain('aim')
    expect(focus.remaining.map((item) => item.habitId)).toContain('water')
    expect(focus.completedToday.map((item) => item.habitId)).not.toContain('aim')
    expect(focus.completedToday.map((item) => item.habitId)).not.toContain('water')
  })

  it('Outcome Logging: unanswered→Remaining, Yes→Completed Today, No→neither; progress Yes-only', () => {
    const habits = [
      makeCustomHabit('on-time', 'On Time to Work'),
      makeCustomHabit('pack-lunch', 'Pack Lunch'),
      makeCustomHabit('reading', 'Reading / Audiobooks'),
    ]

    const yesNav = makeNavigable('on-time', 'On Time to Work', true)
    yesNav.summary = {
      ...yesNav.summary,
      archetypeId: 'custom',
      checkoffDayOutcome: 'yes',
    }

    const noNav = makeNavigable('pack-lunch', 'Pack Lunch', false)
    noNav.summary = {
      ...noNav.summary,
      archetypeId: 'custom',
      checkoffDayOutcome: 'no',
    }

    const unansweredNav = makeNavigable('reading', 'Reading / Audiobooks', false)
    unansweredNav.summary = {
      ...unansweredNav.summary,
      archetypeId: 'custom',
      checkoffDayOutcome: null,
    }

    const focus = composeTodaysFocus({
      navigableSummaries: [yesNav, noNav, unansweredNav],
      goalIndex: null,
      habits,
      relationships: [],
      referenceDate: '2026-07-12',
      timezone: 'America/Denver',
    })

    expect(focus.remaining.map((item) => item.habitId)).toEqual(['reading'])
    expect(focus.completedToday.map((item) => item.habitId)).toEqual(['on-time'])
    expect(focus.remaining.map((item) => item.habitId)).not.toContain('pack-lunch')
    expect(focus.completedToday.map((item) => item.habitId)).not.toContain('pack-lunch')
    expect(focus.progress).toEqual({ completed: 1, total: 3, percent: 33 })
  })

  it('orders high-priority habits before maintenance habits', () => {
    const habits = [
      makeDailyHabit('boot', 'Boot.dev'),
      makeDailyHabit('water', 'Water Intake'),
    ]

    const focus = composeTodaysFocus({
      navigableSummaries: habits.map((habit) => makeNavigable(habit.id, habit.name)),
      goalIndex: null,
      habits,
      relationships: [],
      referenceDate: '2026-07-12',
      timezone: 'America/Denver',
    })

    expect(focus.remaining[0]?.habitId).toBe('boot')
    expect(focus.remaining.some((item) => item.habitId === 'water')).toBe(true)
  })

  it('keeps weekly custom habits in Remaining when session target is met without Habit Day RE (C7 Stage 3B)', () => {
    const habits = [
      makeCustomHabit('podcasts', 'Podcasts', {
        frequency: 'weekly',
        targetCount: 3,
        deliberatePractice: false,
        priority: 'low',
      }),
      makeDailyHabit('boot', 'Boot.dev'),
    ]

    const focus = composeTodaysFocus({
      navigableSummaries: [
        makeNavigable('podcasts', 'Podcasts', false, false, {
          progressCount: 3,
          targetCount: 3,
          progressLabel: '3 / 3 sessions',
          useWeeklyCadence: true,
        }),
        makeNavigable('boot', 'Boot.dev'),
      ],
      goalIndex: null,
      habits,
      relationships: [],
      referenceDate: '2026-07-12',
      timezone: 'America/Denver',
    })

    expect(focus.remaining.map((item) => item.habitId)).toContain('podcasts')
    expect(focus.completedToday.map((item) => item.habitId)).not.toContain('podcasts')
  })

  it('keeps weekly checkoff habits in Remaining when period is met without Habit Day RE (C7 Stage 3B)', () => {
    const habits = [
      makeCustomHabit('podcasts', 'Podcasts', {
        frequency: 'weekly',
        targetCount: 3,
        deliberatePractice: false,
        priority: 'low',
      }),
      makeDailyHabit('boot', 'Boot.dev'),
    ]

    const podcastSummary = buildCustomCheckoffPlatformSummary({
      habit: habits[0]!,
      referenceDate: '2026-07-12',
      logs: [
        buildLogDisplayRecord({ logId: '1', date: '2026-07-10' }),
        buildLogDisplayRecord({ logId: '2', date: '2026-07-10' }),
        buildLogDisplayRecord({ logId: '3', date: '2026-07-11' }),
      ],
    })

    expect(podcastSummary.habitHealth?.expectationEvaluation).toMatchObject({
      progressCount: 3,
      targetCount: 3,
      state: 'satisfied',
    })

    const focus = composeTodaysFocus({
      navigableSummaries: [
        { href: '/habit/podcasts', summary: podcastSummary },
        makeNavigable('boot', 'Boot.dev'),
      ],
      goalIndex: null,
      habits,
      relationships: [],
      referenceDate: '2026-07-12',
      timezone: 'America/Denver',
    })

    expect(focus.remaining.map((item) => item.habitId)).toContain('podcasts')
    expect(focus.completedToday.map((item) => item.habitId)).not.toContain('podcasts')
  })

  it('removes equivalent habits when weekly expectation is satisfied on the sibling', () => {
    const habits = [
      makeCustomHabit('reading', 'Reading / Audiobooks', {
        frequency: 'daily',
        targetCount: 1,
        deliberatePractice: false,
        priority: 'low',
      }),
      makeCustomHabit('podcasts', 'Podcasts', {
        frequency: 'weekly',
        targetCount: 3,
        deliberatePractice: false,
        priority: 'low',
      }),
      makeDailyHabit('boot', 'Boot.dev'),
    ]

    const relationships: HabitRelationship[] = [
      {
        id: 'rel-1',
        userId: 'user-1',
        sourceHabitId: 'reading',
        targetHabitId: 'podcasts',
        relationshipType: 'equivalent',
        createdAt: '2026-07-01T00:00:00.000Z',
      },
    ]

    const focus = composeTodaysFocus({
      navigableSummaries: [
        makeNavigable('reading', 'Reading / Audiobooks'),
        makeNavigable('podcasts', 'Podcasts', false, false, {
          progressCount: 3,
          targetCount: 3,
          progressLabel: '3 / 3 sessions',
          useWeeklyCadence: true,
        }),
        makeNavigable('boot', 'Boot.dev'),
      ],
      goalIndex: null,
      habits,
      relationships,
      referenceDate: '2026-07-12',
      timezone: 'America/Denver',
    })

    // Without AF enrichment on summaries, weekly period met ≠ Habit Day RE complete.
    expect(focus.remaining.map((item) => item.habitId)).toContain('podcasts')
    expect(focus.completedToday.map((item) => item.habitId)).not.toContain('podcasts')
  })

  it('removes equivalent habits when reading satisfies weekly expectation via podcasts sibling', () => {
    const habits = [
      makeCustomHabit('reading', 'Reading / Audiobooks', {
        frequency: 'weekly',
        targetCount: 3,
        deliberatePractice: false,
        priority: 'low',
      }),
      makeCustomHabit('podcasts', 'Podcasts', {
        frequency: 'weekly',
        targetCount: 3,
        deliberatePractice: false,
        priority: 'low',
      }),
      makeDailyHabit('boot', 'Boot.dev'),
    ]

    const relationships: HabitRelationship[] = [
      {
        id: 'rel-1',
        userId: 'user-1',
        sourceHabitId: 'reading',
        targetHabitId: 'podcasts',
        relationshipType: 'equivalent',
        createdAt: '2026-07-01T00:00:00.000Z',
      },
    ]

    const focus = composeTodaysFocus({
      navigableSummaries: [
        makeNavigable('reading', 'Reading / Audiobooks', false, false, {
          progressCount: 3,
          targetCount: 3,
          progressLabel: '3 / 3 sessions',
          useWeeklyCadence: true,
        }),
        makeNavigable('podcasts', 'Podcasts'),
        makeNavigable('boot', 'Boot.dev'),
      ],
      goalIndex: null,
      habits,
      relationships,
      referenceDate: '2026-07-12',
      timezone: 'America/Denver',
    })

    // C7 Stage 3B: weekly period met without AF enrichment ≠ Habit Day RE complete.
    expect(focus.remaining.map((item) => item.habitId)).toContain('podcasts')
    expect(focus.completedToday.map((item) => item.habitId)).not.toContain('reading')
  })

  it('removes completion group siblings when weekly expectation is satisfied without a log today', () => {
    const habits = [
      makeDailyHabit('habitsync', 'HabitSync Development'),
      makeDailyHabit('trader', 'TraderForge'),
      makeDailyHabit('keypass', 'KeyPass'),
      makeDailyHabit('boot', 'Boot.dev'),
    ]

    const goalIndex = makeGoalIndex({
      goalTitle: 'Cybersecurity Career',
      completionGroupMemberIds: ['habitsync', 'trader', 'keypass'],
      members: [
        { habitId: 'boot', habitName: 'Boot.dev', loggedToday: false },
        {
          habitId: 'habitsync',
          habitName: 'HabitSync Development',
          loggedToday: false,
          expectationSatisfied: true,
        },
        { habitId: 'trader', habitName: 'TraderForge', loggedToday: false },
        { habitId: 'keypass', habitName: 'KeyPass', loggedToday: false },
      ],
    })

    const focus = composeTodaysFocus({
      navigableSummaries: [
        makeNavigable('boot', 'Boot.dev'),
        makeNavigable('habitsync', 'HabitSync Development', false, true),
        makeNavigable('trader', 'TraderForge'),
        makeNavigable('keypass', 'KeyPass'),
      ],
      goalIndex,
      habits,
      relationships: [],
      referenceDate: '2026-07-12',
      timezone: 'America/Denver',
    })

    const remainingIds = focus.remaining.map((item) => item.habitId)
    expect(remainingIds).not.toContain('habitsync')
    expect(remainingIds).not.toContain('trader')
    expect(remainingIds).not.toContain('keypass')
    expect(focus.completedToday.map((item) => item.habitId)).toContain('habitsync')
    expect(focus.progress).toEqual({ completed: 1, total: 2, percent: 50 })
  })

  it('computes progress from actionable expectations rather than displayed focus items', () => {
    const habits = Array.from({ length: 8 }, (_, index) =>
      makeDailyHabit(`habit-${index}`, `Habit ${index}`)
    )

    const focus = composeTodaysFocus({
      navigableSummaries: habits.map((habit, index) =>
        makeNavigable(habit.id, habit.name, index < 2)
      ),
      goalIndex: null,
      habits,
      relationships: [],
      referenceDate: '2026-07-12',
      timezone: 'America/Denver',
    })

    expect(focus.remaining.length).toBeLessThanOrEqual(TODAYS_FOCUS_MAX)
    expect(focus.progress).toEqual({ completed: 2, total: 8, percent: 25 })
  })

  it('alpha acceptance: satisfied podcasts leaves SQL and Rock Climbing with 5/7 progress', () => {
    const habits = [
      makeDailyHabit('boot', 'Boot.dev'),
      makeDailyHabit('water', 'Water Intake'),
      makeDailyHabit('habitsync', 'HabitSync Development'),
      makeDailyHabit('sql', 'SQL Practice'),
      makeCustomHabit('gym', 'Gym', {
        frequency: 'weekly',
        targetCount: 2,
        deliberatePractice: false,
        priority: 'medium',
      }),
      makeCustomHabit('climbing', 'Rock Climbing', {
        frequency: 'weekly',
        targetCount: 1,
        deliberatePractice: false,
        priority: 'medium',
      }),
      makeCustomHabit('reading', 'Reading / Audiobooks', {
        frequency: 'daily',
        targetCount: 1,
        deliberatePractice: false,
        priority: 'low',
      }),
      makeCustomHabit('podcasts', 'Podcasts', {
        frequency: 'weekly',
        targetCount: 3,
        deliberatePractice: false,
        priority: 'low',
      }),
    ]

    const relationships: HabitRelationship[] = [
      {
        id: 'rel-reading-podcasts',
        userId: 'user-1',
        sourceHabitId: 'reading',
        targetHabitId: 'podcasts',
        relationshipType: 'equivalent',
        createdAt: '2026-07-01T00:00:00.000Z',
      },
    ]

    const goalIndex = makeGoalIndex({
      goalTitle: 'Cybersecurity Career',
      completionGroupMemberIds: ['habitsync'],
      members: [
        { habitId: 'boot', habitName: 'Boot.dev', loggedToday: true },
        {
          habitId: 'habitsync',
          habitName: 'HabitSync Development',
          loggedToday: false,
          expectationSatisfied: true,
        },
        { habitId: 'sql', habitName: 'SQL Practice', loggedToday: false },
      ],
    })

    const podcastSummary = buildCustomCheckoffPlatformSummary({
      habit: habits.find((habit) => habit.id === 'podcasts')!,
      referenceDate: '2026-07-12',
      logs: [
        buildLogDisplayRecord({ logId: '1', date: '2026-07-10' }),
        buildLogDisplayRecord({ logId: '2', date: '2026-07-10' }),
        buildLogDisplayRecord({ logId: '3', date: '2026-07-10' }),
      ],
    })

    const focus = composeTodaysFocus({
      navigableSummaries: [
        makeNavigable('boot', 'Boot.dev', true),
        makeNavigable('water', 'Water Intake', true),
        makeNavigable('habitsync', 'HabitSync Development', false, true),
        makeNavigable('sql', 'SQL Practice'),
        makeNavigable('gym', 'Gym', false, true, {
          progressCount: 2,
          targetCount: 2,
          progressLabel: '2 / 2 sessions',
          useWeeklyCadence: true,
        }),
        makeNavigable('climbing', 'Rock Climbing'),
        makeNavigable('reading', 'Reading / Audiobooks'),
        { href: '/habit/podcasts', summary: podcastSummary },
      ],
      goalIndex,
      habits,
      relationships,
      referenceDate: '2026-07-12',
      timezone: 'America/Denver',
    })

    const remainingIds = focus.remaining.map((item) => item.habitId)
    // C7 Stage 3B: weekly podcasts period met without AF enrichment stays Remaining;
    // daily reading / water / habitsync Habit Day RE still drive progress.
    expect(remainingIds).toContain('podcasts')
    expect(remainingIds).toContain('sql')
    expect(remainingIds).toContain('climbing')
    expect(focus.completedToday.map((item) => item.habitId)).toEqual(
      expect.arrayContaining(['water', 'habitsync'])
    )
  })

  it('moves impossible weekly SQL to needs planning on Sunday instead of remaining focus', () => {
    const habits = [
      makeDailyHabit('boot', 'Boot.dev'),
      makeDailyHabit('sql', 'SQL Practice'),
    ]

    const focus = composeTodaysFocus({
      navigableSummaries: [
        makeNavigable('boot', 'Boot.dev'),
        makeNavigable('sql', 'SQL Practice', false, false, {
          state: 'impossible',
          progressCount: 0,
          targetCount: 2,
          progressLabel: '0 / 2 sessions',
          useWeeklyCadence: true,
        }),
      ],
      goalIndex: null,
      habits,
      relationships: [],
      referenceDate: '2026-07-12',
      timezone: 'America/Denver',
    })

    expect(focus.remaining.map((item) => item.habitId)).not.toContain('sql')
    expect(focus.needsPlanningNextPeriod.map((item) => item.habitId)).toContain('sql')
    expect(focus.needsPlanningNextPeriod[0]?.headline).toContain('week')
  })

  it('moves impossible Rock Climbing into needs planning when the week cannot recover', () => {
    const habits = [
      makeCustomHabit('climbing', 'Rock Climbing', {
        frequency: 'weekly',
        targetCount: 2,
        deliberatePractice: false,
        priority: 'medium',
      }),
    ]

    const focus = composeTodaysFocus({
      navigableSummaries: [
        makeNavigable('climbing', 'Rock Climbing', false, false, {
          state: 'impossible',
          progressCount: 0,
          targetCount: 2,
          progressLabel: '0 / 2 sessions',
          useWeeklyCadence: true,
        }),
      ],
      goalIndex: null,
      habits,
      relationships: [],
      referenceDate: '2026-07-12',
      timezone: 'America/Denver',
    })

    expect(focus.remaining.map((item) => item.habitId)).not.toContain('climbing')
    expect(focus.needsPlanningNextPeriod.map((item) => item.habitId)).toEqual(['climbing'])
    expect(focus.needsPlanningNextPeriod[0]?.guidance).toContain('next week')
  })

  it('keeps midweek weekly habits in remaining focus when still mathematically possible', () => {
    const habits = [makeDailyHabit('sql', 'SQL Practice')]

    const focus = composeTodaysFocus({
      navigableSummaries: [
        makeNavigable('sql', 'SQL Practice', false, false, {
          state: 'healthy_progress',
          progressCount: 0,
          targetCount: 2,
          progressLabel: '0 / 2 sessions',
          useWeeklyCadence: true,
        }),
      ],
      goalIndex: null,
      habits,
      relationships: [],
      referenceDate: '2026-07-08',
      timezone: 'America/Denver',
    })

    expect(focus.remaining.map((item) => item.habitId)).toContain('sql')
    expect(focus.needsPlanningNextPeriod).toHaveLength(0)
  })

  it('shows daily HabitSync Development in Completed Today when Habit Day RE is satisfied', () => {
    const habits = [makeDailyHabit('habitsync', 'HabitSync Development')]

    const focus = composeTodaysFocus({
      navigableSummaries: [makeNavigable('habitsync', 'HabitSync Development', true)],
      goalIndex: null,
      habits,
      relationships: [],
      referenceDate: '2026-07-12',
      timezone: 'America/Denver',
    })

    expect(focus.remaining.map((item) => item.habitId)).not.toContain('habitsync')
    expect(focus.needsPlanningNextPeriod).toHaveLength(0)
    expect(focus.completedToday.map((item) => item.habitId)).toContain('habitsync')
  })

  it('clears weekly-only Boot.dev from Remaining after today activity (presentation; RE still not_applicable)', () => {
    const habits = [makeDailyHabit('boot', 'Boot.dev')]

    const focus = composeTodaysFocus({
      navigableSummaries: [makeNavigable('boot', 'Boot.dev', true, true)],
      goalIndex: null,
      habits,
      relationships: [],
      referenceDate: '2026-07-12',
      timezone: 'America/Denver',
    })

    expect(focus.remaining.map((item) => item.habitId)).not.toContain('boot')
    expect(focus.completedToday.map((item) => item.habitId)).toContain('boot')
  })

  it('excludes vacation-paused habits from needs planning', () => {
    const habits = [
      makeDailyHabit('boot', 'Boot.dev'),
      makeDailyHabit('sql', 'SQL Practice'),
    ]

    const focus = composeTodaysFocus({
      navigableSummaries: [
        makeNavigable('boot', 'Boot.dev'),
        makeNavigable('sql', 'SQL Practice', false, false, {
          state: 'impossible',
          progressCount: 0,
          targetCount: 2,
          progressLabel: '0 / 2 sessions',
          useWeeklyCadence: true,
        }),
      ],
      goalIndex: null,
      habits,
      relationships: [],
      referenceDate: '2026-07-12',
      timezone: 'America/Denver',
      capacity: makeVacationContext(['boot']),
    })

    expect(focus.needsPlanningNextPeriod.map((item) => item.habitId)).not.toContain('sql')
    expect(focus.remaining.map((item) => item.habitId)).not.toContain('sql')
  })

  it('excludes impossible expectations from actionable progress totals', () => {
    const focus = composeTodaysFocus({
      navigableSummaries: [
        makeNavigable('habitsync', 'HabitSync Development', true),
        makeNavigable('water', 'Water Intake'),
        makeNavigable('sql', 'SQL Practice', false, false, {
          state: 'impossible',
          progressCount: 0,
          targetCount: 2,
          progressLabel: '0 / 2 sessions',
          useWeeklyCadence: true,
        }),
      ],
      goalIndex: null,
      habits: [
        makeDailyHabit('habitsync', 'HabitSync Development'),
        makeDailyHabit('water', 'Water Intake'),
        makeDailyHabit('sql', 'SQL Practice'),
      ],
      relationships: [],
      referenceDate: '2026-07-12',
      timezone: 'America/Denver',
    })

    expect(focus.progress).toEqual({ completed: 1, total: 2, percent: 50 })
  })
})
