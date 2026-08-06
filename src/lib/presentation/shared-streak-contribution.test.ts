import { describe, expect, it } from 'vitest'

import { collectConsistencyStreakDateKeys } from '@/lib/consistency'
import { buildLogDisplayRecord } from '@/lib/analytics/test-fixtures'

import { formatSharedStreakContributionSection } from './alternative-fulfillment-dashboard'
import { PRESENTATION_TERMINOLOGY } from './terminology'
import {
  allocateIntegerPercents,
  buildSharedStreakContributionBreakdown,
} from './shared-streak-contribution'
import { resolveSharedStreakContributionForCluster } from './resolve-shared-streak-contribution'

describe('allocateIntegerPercents', () => {
  it('sums to 100 for typical splits', () => {
    const percents = allocateIntegerPercents([5, 2])
    expect(percents.reduce((sum, value) => sum + value, 0)).toBe(100)
    expect(percents).toEqual([71, 29])
  })

  it('handles rounding remainders without exceeding 100', () => {
    const percents = allocateIntegerPercents([1, 1, 1])
    expect(percents.reduce((sum, value) => sum + value, 0)).toBe(100)
  })
})

describe('buildSharedStreakContributionBreakdown', () => {
  it('composes independent activity counts with no Both category', () => {
    const breakdown = buildSharedStreakContributionBreakdown({
      sharedStreakLength: 3,
      periodUnit: 'week',
      activityUnit: 'session',
      members: [
        { habitId: 'reading', habitName: 'Reading / Audiobooks', activityCount: 5 },
        { habitId: 'podcasts', habitName: 'Podcasts', activityCount: 2 },
      ],
    })

    expect(breakdown).not.toBeNull()
    expect(breakdown!.sharedStreakDays).toBe(3)
    expect(breakdown!.periodUnit).toBe('week')
    expect(breakdown!.activityUnit).toBe('session')
    expect(breakdown!.rows).toHaveLength(2)
    expect(breakdown!.rows.reduce((sum, row) => sum + row.percent, 0)).toBe(100)
    expect(breakdown!.rows.every((row) => row.kind === 'member')).toBe(true)
    expect(breakdown!.rows.some((row) => row.label === 'Both')).toBe(false)

    const byLabel = Object.fromEntries(breakdown!.rows.map((row) => [row.label, row]))
    expect(byLabel['Reading / Audiobooks']).toMatchObject({ days: 5, percent: 71 })
    expect(byLabel.Podcasts).toMatchObject({ days: 2, percent: 29 })
  })

  it('shows 100% for a single active member inside the streak', () => {
    const breakdown = buildSharedStreakContributionBreakdown({
      sharedStreakLength: 2,
      periodUnit: 'week',
      activityUnit: 'session',
      members: [
        { habitId: 'reading', habitName: 'Reading', activityCount: 6 },
        { habitId: 'podcasts', habitName: 'Podcasts', activityCount: 0 },
      ],
    })

    expect(breakdown!.rows).toHaveLength(1)
    expect(breakdown!.rows[0]).toMatchObject({
      label: 'Reading',
      days: 6,
      percent: 100,
    })
  })
})

describe('resolveSharedStreakContributionForCluster', () => {
  const weeklyConfig = {
    portfolioCadence: { preset: 'weekly', daysPerWeek: 1 },
    habitExpectation: {
      frequency: 'weekly',
      targetCount: 3,
      deliberatePractice: false,
      priority: 'low',
    },
  }

  function makeHabit(id: string, name: string, config = weeklyConfig) {
    return {
      id,
      name,
      activity_archetype_id: 'custom',
      archetype_config: config,
      is_active: true,
      created_at: '2026-01-01T00:00:00.000Z',
      user_id: 'u1',
    }
  }

  it('composes day-aggregation activity inside the shared Active Streak', () => {
    const dailyConfig = {
      habitExpectation: { frequency: 'daily', targetCount: 1, priority: 'low' },
    }
    const reading = makeHabit('reading', 'Reading', dailyConfig)
    const podcasts = makeHabit('podcasts', 'Podcasts', dailyConfig)

    const logsByHabitId = new Map([
      [
        'reading',
        [
          buildLogDisplayRecord({ logId: 'r1', date: '2026-06-01' }),
          buildLogDisplayRecord({ logId: 'r2', date: '2026-06-02' }),
          buildLogDisplayRecord({ logId: 'r3', date: '2026-06-03' }),
        ],
      ],
      [
        'podcasts',
        [
          buildLogDisplayRecord({ logId: 'p1', date: '2026-06-03' }),
          buildLogDisplayRecord({ logId: 'p2', date: '2026-06-04' }),
          buildLogDisplayRecord({ logId: 'p3', date: '2026-06-05' }),
        ],
      ],
    ])

    const pooled = ['2026-06-01', '2026-06-02', '2026-06-03', '2026-06-04', '2026-06-05']
    const streakLength = collectConsistencyStreakDateKeys(pooled, {
      referenceDate: '2026-06-05',
    }).length

    const breakdown = resolveSharedStreakContributionForCluster({
      memberHabits: [reading, podcasts] as never,
      logsByHabitId,
      referenceDate: '2026-06-05',
      aggregationType: 'days',
    })

    expect(breakdown!.sharedStreakDays).toBe(streakLength)
    expect(breakdown!.activityUnit).toBe('day')
    // Reading has 3 days in streak, Podcasts 3 — overlapping day counted for both.
    expect(breakdown!.rows.find((row) => row.label === 'Reading')?.days).toBe(3)
    expect(breakdown!.rows.find((row) => row.label === 'Podcasts')?.days).toBe(3)
    expect(breakdown!.rows.reduce((sum, row) => sum + row.percent, 0)).toBe(100)
    expect(breakdown!.rows.some((row) => row.label === 'Both')).toBe(false)
  })

  it('composes session counts inside weekly shared streak windows', () => {
    // Three consecutive weeks satisfied by pooled sessions (target 3/week):
    // Week A: Reading×2 + Podcasts×1
    // Week B: Reading×3
    // Week C: Podcasts×3
    // Composition: Reading 5 sessions, Podcasts 4 sessions
    const reading = makeHabit('reading', 'Reading / Audiobooks')
    const podcasts = makeHabit('podcasts', 'Podcasts')

    const logsByHabitId = new Map([
      [
        'reading',
        [
          buildLogDisplayRecord({ logId: 'r1', date: '2026-06-22' }),
          buildLogDisplayRecord({ logId: 'r2', date: '2026-06-23' }),
          buildLogDisplayRecord({ logId: 'r3', date: '2026-06-29' }),
          buildLogDisplayRecord({ logId: 'r4', date: '2026-06-30' }),
          buildLogDisplayRecord({ logId: 'r5', date: '2026-07-01' }),
        ],
      ],
      [
        'podcasts',
        [
          buildLogDisplayRecord({ logId: 'p1', date: '2026-06-24' }),
          buildLogDisplayRecord({ logId: 'p2', date: '2026-07-06' }),
          buildLogDisplayRecord({ logId: 'p3', date: '2026-07-07' }),
          buildLogDisplayRecord({ logId: 'p4', date: '2026-07-08' }),
        ],
      ],
    ])

    const breakdown = resolveSharedStreakContributionForCluster({
      memberHabits: [reading, podcasts] as never,
      logsByHabitId,
      referenceDate: '2026-07-08',
      aggregationType: 'sessions',
    })

    expect(breakdown).not.toBeNull()
    expect(breakdown!.sharedStreakDays).toBe(3)
    expect(breakdown!.periodUnit).toBe('week')
    expect(breakdown!.activityUnit).toBe('session')
    expect(breakdown!.rows.reduce((sum, row) => sum + row.percent, 0)).toBe(100)
    expect(breakdown!.rows.some((row) => row.label === 'Both')).toBe(false)

    const byLabel = Object.fromEntries(breakdown!.rows.map((row) => [row.label, row]))
    expect(byLabel['Reading / Audiobooks']?.days).toBe(5)
    expect(byLabel.Podcasts?.days).toBe(4)
  })
})

describe('formatSharedStreakContributionSection', () => {
  it('labels composition as activity during the streak, not contribution/streak length', () => {
    const breakdown = buildSharedStreakContributionBreakdown({
      sharedStreakLength: 3,
      periodUnit: 'week',
      activityUnit: 'session',
      members: [
        { habitId: 'reading', habitName: 'Reading / Audiobooks', activityCount: 9 },
        { habitId: 'podcasts', habitName: 'Podcasts', activityCount: 3 },
      ],
    })!

    const section = formatSharedStreakContributionSection(breakdown)
    expect(section.title).toBe(PRESENTATION_TERMINOLOGY.activityDuringThisStreak)
    expect(section.lines[0]).toContain('sessions')
    expect(section.lines.some((line) => line.includes('9 sessions'))).toBe(true)
  })
})
