import { describe, expect, it } from 'vitest'

import { buildLogDisplayRecord } from '@/lib/analytics/test-fixtures'

import {
  buildCheckoffRecentActivity,
  buildEquivalentRecentActivityItems,
  buildLearningRecentActivity,
  buildSleepRecentActivity,
  buildWaterRecentActivity,
  formatActivityTimelineLabel,
  groupRecentActivityByDate,
} from './recent-activity-timeline'

describe('recent-activity-timeline', () => {
  it('labels estimated sleep rows distinctly', () => {
    const items = buildSleepRecentActivity([
      {
        logId: '1',
        date: '2026-07-12',
        performedAt: '2026-07-12T08:00:00Z',
        loggedAt: null,
        durationHours: 7.5,
        confidence: 'estimated',
        initializationSource: 'alpha_bootstrap',
      },
      {
        logId: '2',
        date: '2026-07-11',
        performedAt: '2026-07-11T08:00:00Z',
        loggedAt: null,
        durationHours: 8,
        confidence: 'user_reported',
        initializationSource: null,
      },
    ])

    expect(items[0]?.badge).toBe('Estimated')
    expect(items[0]?.logId).toBe('1')
    expect(items[1]?.badge).toBeUndefined()
    expect(items[1]?.logId).toBe('2')
  })

  it('shows learning topic instead of boolean lesson flag', () => {
    const items = buildLearningRecentActivity([
      {
        logId: '1',
        date: '2026-07-12',
        performedAt: '2026-07-12T12:00:00Z',
        loggedAt: null,
        durationMinutes: 45,
        topic: 'Boot.dev',
        lessonCompleted: true,
        projectWork: false,
      },
    ])

    expect(items[0]?.detail).toContain('45 min')
    expect(items[0]?.detail).toContain('Boot.dev')
    expect(items[0]?.detail).not.toContain('true lessons')
    expect(items[0]?.logId).toBe('1')
  })

  it('groups timeline rows by date with relative habit day labels', () => {
    const items = buildLearningRecentActivity([
      {
        logId: '1',
        date: '2026-07-12',
        performedAt: '2026-07-12T12:00:00Z',
        loggedAt: null,
        durationMinutes: 30,
        topic: 'Morning',
      },
      {
        logId: '2',
        date: '2026-07-12',
        performedAt: '2026-07-12T18:00:00Z',
        loggedAt: null,
        durationMinutes: 45,
        topic: 'Evening',
      },
    ])

    const grouped = groupRecentActivityByDate(items, '2026-07-12')
    expect(grouped).toHaveLength(1)
    expect(grouped[0]?.label).toBe('Today')
    expect(grouped[0]?.items).toHaveLength(2)
    expect(formatActivityTimelineLabel('2026-07-11', '2026-07-12')).toBe('Yesterday')
  })

  it('exposes log ids on water and checkoff rows for delete actions', () => {
    const water = buildWaterRecentActivity([
      {
        logId: 'w1',
        date: '2026-07-12',
        performedAt: '2026-07-12T10:00:00Z',
        loggedAt: null,
        amountOz: 16,
      },
      {
        logId: 'w2',
        date: '2026-07-12',
        performedAt: '2026-07-12T14:00:00Z',
        loggedAt: null,
        amountOz: 8,
      },
    ])
    expect(water.map((item) => item.logId)).toEqual(['w2', 'w1'])
    expect(water[0]?.detail).toBe('8 oz')

    const checkoff = buildCheckoffRecentActivity([
      buildLogDisplayRecord({
        logId: 'c1',
        date: '2026-07-12',
        metadata: { completionOutcome: 'yes' },
      }),
    ])
    expect(checkoff[0]?.logId).toBe('c1')
  })

  it('builds equivalent recent activity as deletable log rows', () => {
    const items = buildEquivalentRecentActivityItems({
      habitId: 'podcasts',
      relationships: [
        {
          id: 'rel-1',
          userId: 'user-1',
          sourceHabitId: 'reading',
          targetHabitId: 'podcasts',
          relationshipType: 'equivalent',
          createdAt: '2026-07-01T00:00:00.000Z',
        },
      ],
      logsByHabitId: new Map([
        [
          'podcasts',
          [
            buildLogDisplayRecord({
              logId: 'p1',
              date: '2026-07-12',
              metadata: { completionOutcome: 'yes' },
            }),
          ],
        ],
        [
          'reading',
          [
            buildLogDisplayRecord({
              logId: 'r1',
              date: '2026-07-11',
              metadata: { completionOutcome: 'no' },
            }),
          ],
        ],
      ]),
      habitNameById: new Map([
        ['podcasts', 'Podcasts'],
        ['reading', 'Reading / Audiobooks'],
      ]),
    })

    expect(items).toHaveLength(2)
    expect(items[0]).toMatchObject({ logId: 'p1', date: '2026-07-12' })
    expect(items[0]?.detail).toContain('Podcast')
    expect(items[1]).toMatchObject({ logId: 'r1', date: '2026-07-11' })
  })
})
