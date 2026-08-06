import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { CapacityContext } from '@/lib/capacity/resolve-capacity-context'
import type { HabitRelationship } from '@/lib/habits/habit-relationship-types'

const buildAllHabitPlatformSummaries = vi.hoisted(() => vi.fn())
const fetchLogsForDisplay = vi.hoisted(() => vi.fn())
const enrichPlatformSummariesWithHabitDayOutcomes = vi.hoisted(() => vi.fn())
const enrichPlatformSummariesWithAlternativeFulfillment = vi.hoisted(() => vi.fn())

vi.mock('@/lib/archetypes/platform-analytics', () => ({
  buildAllHabitPlatformSummaries,
}))

vi.mock('@/lib/analytics/fetch-sessions', () => ({
  fetchLogsForDisplay,
}))

vi.mock('@/lib/presentation/habit-day-not-today', () => ({
  enrichPlatformSummariesWithHabitDayOutcomes,
}))

vi.mock('@/lib/habits/apply-alternative-fulfillment-to-summaries', () => ({
  enrichPlatformSummariesWithAlternativeFulfillment,
}))

import { buildCanonicalEnrichedPlatformSummaries } from './build-canonical-enriched-platform-summaries'

const CAPACITY = {
  referenceDate: '2026-07-25',
  events: [],
  habitGoalMap: { a: 'goal-1' },
} satisfies CapacityContext

const HABITS = [
  {
    id: 'a',
    name: 'Aim',
    user_id: 'u',
    is_active: true,
    activity_archetype_id: 'aim_training',
    archetype_config: {},
    created_at: '2026-01-01T00:00:00.000Z',
  },
] as never

const RELATIONSHIPS: HabitRelationship[] = []

describe('buildCanonicalEnrichedPlatformSummaries', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    buildAllHabitPlatformSummaries.mockResolvedValue([
      { habitId: 'a', habitName: 'Aim' },
    ])
    fetchLogsForDisplay.mockResolvedValue([{ logId: '1', date: '2026-07-25' }])
    enrichPlatformSummariesWithHabitDayOutcomes.mockImplementation(
      ({ summaries }) => summaries.map((summary: { habitId: string }) => ({
        ...summary,
        checkoffDayOutcome: null,
      }))
    )
    enrichPlatformSummariesWithAlternativeFulfillment.mockImplementation(
      ({ summaries }) =>
        summaries.map((summary: { habitId: string }) => ({
          ...summary,
          alternativeFulfillment: undefined,
        }))
    )
  })

  it('passes Capacity into summary build before Habit Day and AF enrichment', async () => {
    const callOrder: string[] = []
    buildAllHabitPlatformSummaries.mockImplementation(async () => {
      callOrder.push('build')
      return [{ habitId: 'a', habitName: 'Aim' }]
    })
    enrichPlatformSummariesWithHabitDayOutcomes.mockImplementation(({ summaries }) => {
      callOrder.push('habitDay')
      return summaries
    })
    enrichPlatformSummariesWithAlternativeFulfillment.mockImplementation(({ summaries }) => {
      callOrder.push('af')
      return summaries
    })

    const result = await buildCanonicalEnrichedPlatformSummaries({
      supabase: {} as never,
      habits: HABITS,
      referenceDate: '2026-07-25',
      capacity: CAPACITY,
      relationships: RELATIONSHIPS,
    })

    expect(buildAllHabitPlatformSummaries).toHaveBeenCalledWith(
      expect.anything(),
      HABITS,
      '2026-07-25',
      CAPACITY
    )
    expect(enrichPlatformSummariesWithAlternativeFulfillment).toHaveBeenCalledWith(
      expect.objectContaining({
        capacity: CAPACITY,
        referenceDate: '2026-07-25',
        relationships: RELATIONSHIPS,
      })
    )
    expect(callOrder).toEqual(['build', 'habitDay', 'af'])
    expect(result.summaries).toHaveLength(1)
    expect(result.logsByHabitId.get('a')).toHaveLength(1)
  })
})
