import { describe, expect, it } from 'vitest'

import {
  createInMemoryCapacityEventRepository,
  type CapacityEvent,
} from '@/lib/capacity/capacity-event-repository'
import { buildVacationCapacityEventInput } from '@/lib/capacity/resolve-capacity-context'
import {
  isHabitCommitmentExpectedToday,
  isHabitExpectationPausedByCapacity,
  listActiveCapacityEvents,
  presentHabitCapacityDetailLine,
  resolveHabitCapacityState,
  resolveHabitVacationDateKeys,
  type CapacityContext,
} from '@/lib/capacity'

function makeVacationEvent(
  overrides: Partial<CapacityEvent> = {}
): CapacityEvent {
  return {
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
    activeHabitIds: [],
    optionalHabitIds: [],
    createdAt: '2026-07-01T00:00:00.000Z',
    ...overrides,
  }
}

function makeContext(
  events: CapacityEvent[],
  referenceDate = '2026-07-12',
  habitGoalMap: Record<string, string> = {}
): CapacityContext {
  return { referenceDate, events, habitGoalMap }
}

describe('capacity context resolution', () => {
  it('lists active vacation events for the reference date', () => {
    const active = listActiveCapacityEvents(
      [
        makeVacationEvent(),
        makeVacationEvent({ id: 'future', startDate: '2026-08-01', endDate: '2026-08-07' }),
      ],
      '2026-07-12'
    )

    expect(active).toHaveLength(1)
    expect(active[0]?.type).toBe('vacation')
  })

  it('pauses portfolio-wide habits except active vacation habits', () => {
    const context = makeContext([
      makeVacationEvent({ activeHabitIds: ['boot-id'] }),
    ])

    expect(isHabitExpectationPausedByCapacity('sql-id', context)).toBe(true)
    expect(isHabitExpectationPausedByCapacity('boot-id', context)).toBe(false)
  })

  it('pauses optional vacation habits the same as hidden (engine state)', () => {
    const context = makeContext([
      makeVacationEvent({
        activeHabitIds: ['boot-id'],
        optionalHabitIds: ['aim-id'],
      }),
    ])

    expect(isHabitExpectationPausedByCapacity('aim-id', context)).toBe(true)
    expect(isHabitExpectationPausedByCapacity('sql-id', context)).toBe(true)
    expect(isHabitExpectationPausedByCapacity('boot-id', context)).toBe(false)
  })

  it('supports selective habit targeting for future events', () => {
    const context = makeContext([
      makeVacationEvent({
        affectedHabitIds: ['sql-id', 'climbing-id'],
      }),
    ])

    expect(isHabitExpectationPausedByCapacity('sql-id', context)).toBe(true)
    expect(isHabitExpectationPausedByCapacity('boot-id', context)).toBe(false)
  })

  it('supports goal-scoped pauses', () => {
    const context = makeContext(
      [makeVacationEvent({ affectedGoalIds: ['goal-fitness'] })],
      '2026-07-12',
      { 'climbing-id': 'goal-fitness', 'boot-id': 'goal-career' }
    )

    expect(isHabitExpectationPausedByCapacity('climbing-id', context)).toBe(true)
    expect(isHabitExpectationPausedByCapacity('boot-id', context)).toBe(false)
  })

  it('describes paused habits for dashboard and goal health presentation', () => {
    const state = resolveHabitCapacityState(
      'sql-id',
      makeContext([makeVacationEvent()])
    )

    expect(state.isPaused).toBe(true)
    expect(state.event?.type).toBe('vacation')
  })

  it('treats cadence-expected habits as not committed when paused', () => {
    const context = makeContext([makeVacationEvent()])

    expect(
      isHabitCommitmentExpectedToday({
        habit: { id: 'sql-id', archetype_config: { portfolioCadence: { preset: 'weekly' } } },
        dateKey: '2026-07-12',
        timezone: 'America/Denver',
        capacity: context,
      })
    ).toBe(false)
  })
})

describe('resolveHabitVacationDateKeys — Consistency Contract C9 composition', () => {
  it('enumerates every day of a portfolio-wide pause for an affected habit', () => {
    const context = makeContext([
      makeVacationEvent({ startDate: '2026-07-10', endDate: '2026-07-12' }),
    ])

    expect(resolveHabitVacationDateKeys('sql-id', context)).toEqual([
      '2026-07-10',
      '2026-07-11',
      '2026-07-12',
    ])
  })

  it('excludes habits kept active during the vacation', () => {
    const context = makeContext([
      makeVacationEvent({
        startDate: '2026-07-10',
        endDate: '2026-07-12',
        activeHabitIds: ['boot-id'],
      }),
    ])

    expect(resolveHabitVacationDateKeys('boot-id', context)).toEqual([])
    expect(resolveHabitVacationDateKeys('sql-id', context)).toHaveLength(3)
  })

  it('excludes reduce-strategy events — reducing a target is not vacation', () => {
    const context = makeContext([
      makeVacationEvent({
        startDate: '2026-07-10',
        endDate: '2026-07-12',
        expectationStrategy: 'reduce',
      }),
    ])

    expect(resolveHabitVacationDateKeys('sql-id', context)).toEqual([])
  })

  it('respects goal-scoped pauses', () => {
    const context = makeContext(
      [makeVacationEvent({ startDate: '2026-07-10', endDate: '2026-07-11', affectedGoalIds: ['goal-fitness'] })],
      '2026-07-12',
      { 'climbing-id': 'goal-fitness', 'boot-id': 'goal-career' }
    )

    expect(resolveHabitVacationDateKeys('climbing-id', context)).toEqual([
      '2026-07-10',
      '2026-07-11',
    ])
    expect(resolveHabitVacationDateKeys('boot-id', context)).toEqual([])
  })

  it('keeps historical vacation dates even after the event has completed — streak history stays vacation-transparent', () => {
    const context = makeContext(
      [
        makeVacationEvent({
          startDate: '2026-06-01',
          endDate: '2026-06-03',
          status: 'completed',
          completedAt: '2026-06-04T00:00:00.000Z',
        }),
      ],
      '2026-07-12'
    )

    expect(resolveHabitVacationDateKeys('sql-id', context)).toEqual([
      '2026-06-01',
      '2026-06-02',
      '2026-06-03',
    ])
  })

  it('unions non-overlapping ranges across multiple pause events without duplicates', () => {
    const context = makeContext([
      makeVacationEvent({ id: 'v1', startDate: '2026-07-01', endDate: '2026-07-02' }),
      makeVacationEvent({ id: 'v2', startDate: '2026-07-02', endDate: '2026-07-03' }),
    ])

    expect(resolveHabitVacationDateKeys('sql-id', context)).toEqual([
      '2026-07-01',
      '2026-07-02',
      '2026-07-03',
    ])
  })
})

describe('capacity event repository', () => {
  it('creates vacation events with pause strategy', async () => {
    const repository = createInMemoryCapacityEventRepository()

    const created = await repository.create(
      buildVacationCapacityEventInput({
        userId: 'user-1',
        startDate: '2026-07-15',
        endDate: '2026-07-22',
        activeHabitIds: ['boot-id'],
      })
    )

    expect(created.type).toBe('vacation')
    expect(created.expectationStrategy).toBe('pause')
    expect(created.activeHabitIds).toEqual(['boot-id'])
    expect(created.optionalHabitIds).toEqual([])
  })

  it('stores optional habit ids without treating them as active', async () => {
    const repository = createInMemoryCapacityEventRepository()

    const created = await repository.create(
      buildVacationCapacityEventInput({
        userId: 'user-1',
        startDate: '2026-07-15',
        endDate: '2026-07-22',
        activeHabitIds: ['boot-id'],
        optionalHabitIds: ['aim-id', 'boot-id'],
      })
    )

    expect(created.activeHabitIds).toEqual(['boot-id'])
    expect(created.optionalHabitIds).toEqual(['aim-id'])
  })
})

describe('goal health capacity evidence', () => {
  it('shows paused evidence instead of needs attention during vacation', async () => {
    const { resolveGoalMemberEvidence } = await import('@/lib/goals/goal-health-expectation-evidence')
    const { makeSummary } = await import('@/lib/goals/goal-dashboard.test-helpers')

    const evidence = resolveGoalMemberEvidence(
      {
        habitId: 'sql-id',
        habitName: 'SQL Practice',
        isActive: true,
        archetypeConfig: null,
        platformSummary: makeSummary({
          habitId: 'sql-id',
          habitName: 'SQL Practice',
          archetypeId: 'learning',
          habitHealth: {
            ...makeSummary().habitHealth,
            healthState: 'AT_RISK',
            evidence: {
              evaluatedAt: '2026-07-12',
              components: [],
              inputsSummary: {
                daysSinceLastPerformed: 14,
                recoveryPhase: 'stable',
              },
            },
          },
        }),
        healthLabel: 'Needs Attention',
        overviewHref: '/habit/sql-id/overview',
        latestActivityLabel: null,
      },
      {
        referenceDate: '2026-07-12',
        capacity: makeContext([makeVacationEvent()]),
      }
    )

    expect(evidence.category).toBe('capacity_paused')
    expect(evidence.detailLine).toContain('paused')
    expect(evidence.suppressLegacyAttention).toBe(true)
  })
})

describe('presentHabitCapacityDetailLine — vacation presentation (Consistency Contract § Vacation)', () => {
  it('communicates that a paused expectation preserves streak continuity', () => {
    const context = makeContext([makeVacationEvent()])
    const state = resolveHabitCapacityState('sql-id', context)

    const detailLine = presentHabitCapacityDetailLine(state)

    expect(detailLine).toContain('Vacation Mode')
    expect(detailLine).toContain('paused')
    expect(detailLine).toContain('streak preserved')
  })

  it('returns null when the habit has no active capacity event', () => {
    const context = makeContext([])
    const state = resolveHabitCapacityState('sql-id', context)

    expect(presentHabitCapacityDetailLine(state)).toBeNull()
  })
})
