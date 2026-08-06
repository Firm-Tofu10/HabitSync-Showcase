import { describe, expect, it } from 'vitest'

import { buildLogDisplayRecord } from '@/lib/analytics/test-fixtures'
import type { HabitRelationship } from '@/lib/habits/habit-relationship-types'

import {
  buildEquivalentHabitClusters,
  listEquivalentHabitIds,
} from './equivalent-habit-relationships'
import {
  buildEquivalentRecentActivityTimeline,
  resolveEquivalentActivityChipLabel,
} from './recent-activity-timeline'

const PODCASTS = 'podcasts'
const READING = 'reading'
const GYM = 'gym'
const USER = 'user-1'

function equivalentRelationship(sourceHabitId: string, targetHabitId: string): HabitRelationship {
  return {
    id: `${sourceHabitId}-${targetHabitId}`,
    userId: USER,
    sourceHabitId,
    targetHabitId,
    relationshipType: 'equivalent',
    createdAt: '2026-07-01T00:00:00.000Z',
  }
}

function replacesRelationship(sourceHabitId: string, targetHabitId: string): HabitRelationship {
  return {
    id: `${sourceHabitId}-${targetHabitId}-replaces`,
    userId: USER,
    sourceHabitId,
    targetHabitId,
    relationshipType: 'replaces',
    createdAt: '2026-07-01T00:00:00.000Z',
  }
}

function log(logId: string, date: string) {
  return buildLogDisplayRecord({
    logId,
    date,
    source: 'developer',
  })
}

describe('equivalent-habit-relationships', () => {
  it('returns only the habit when no equivalent relationships exist', () => {
    expect(listEquivalentHabitIds(PODCASTS, [])).toEqual([PODCASTS])
  })

  it('includes one equivalent habit', () => {
    const relationships = [equivalentRelationship(READING, PODCASTS)]
    expect(listEquivalentHabitIds(PODCASTS, relationships).sort()).toEqual([PODCASTS, READING])
  })

  it('merges multiple equivalent habits through relationship cycles', () => {
    const relationships = [
      equivalentRelationship('a', 'b'),
      equivalentRelationship('b', 'c'),
    ]

    expect(listEquivalentHabitIds('c', relationships).sort()).toEqual(['a', 'b', 'c'])
    expect(buildEquivalentHabitClusters(relationships).get('a')).toBe(
      buildEquivalentHabitClusters(relationships).get('c')
    )
  })

  it('ignores unrelated replaces relationships', () => {
    const relationships = [
      equivalentRelationship(READING, PODCASTS),
      replacesRelationship(GYM, PODCASTS),
    ]

    expect(listEquivalentHabitIds(PODCASTS, relationships).sort()).toEqual([PODCASTS, READING])
  })
})

describe('buildEquivalentRecentActivityTimeline', () => {
  const habitNameById = new Map<string, string>([
    [PODCASTS, 'Podcasts'],
    [READING, 'Reading / Audiobooks'],
    [GYM, 'Gym'],
  ])

  it('falls back to single-habit activity when no equivalents exist', () => {
    const timeline = buildEquivalentRecentActivityTimeline({
      habitId: PODCASTS,
      relationships: [],
      logsByHabitId: new Map([[PODCASTS, [log('1', '2026-07-10')]]]),
      habitNameById,
    })

    expect(timeline).toEqual([
      {
        dateKey: '2026-07-10',
        sourceChips: [{ habitId: PODCASTS, label: 'Podcast', count: 1 }],
      },
    ])
  })

  it('merges one equivalent habit and labels each source', () => {
    const timeline = buildEquivalentRecentActivityTimeline({
      habitId: PODCASTS,
      relationships: [equivalentRelationship(READING, PODCASTS)],
      logsByHabitId: new Map([
        [PODCASTS, [log('1', '2026-07-10')]],
        [READING, [log('2', '2026-07-09')]],
      ]),
      habitNameById,
    })

    expect(timeline.map((row) => row.dateKey)).toEqual(['2026-07-10', '2026-07-09'])
    expect(timeline[0]?.sourceChips).toEqual([{ habitId: PODCASTS, label: 'Podcast', count: 1 }])
    expect(timeline[1]?.sourceChips).toEqual([{ habitId: READING, label: 'Audiobook', count: 1 }])
  })

  it('shows both habits on duplicate dates with separate chips', () => {
    const timeline = buildEquivalentRecentActivityTimeline({
      habitId: PODCASTS,
      relationships: [equivalentRelationship(READING, PODCASTS)],
      logsByHabitId: new Map([
        [PODCASTS, [log('1', '2026-07-07')]],
        [READING, [log('2', '2026-07-07')]],
      ]),
      habitNameById,
    })

    expect(timeline).toHaveLength(1)
    expect(timeline[0]?.sourceChips).toEqual([
      { habitId: READING, label: 'Audiobook', count: 1 },
      { habitId: PODCASTS, label: 'Podcast', count: 1 },
    ])
  })

  it('counts duplicate logs on the same day for one habit', () => {
    const timeline = buildEquivalentRecentActivityTimeline({
      habitId: PODCASTS,
      relationships: [equivalentRelationship(READING, PODCASTS)],
      logsByHabitId: new Map([
        [
          PODCASTS,
          [
            log('1', '2026-07-07'),
            log('2', '2026-07-07'),
          ],
        ],
        [READING, [log('3', '2026-07-07')]],
      ]),
      habitNameById,
    })

    expect(timeline[0]?.sourceChips).toEqual([
      { habitId: READING, label: 'Audiobook', count: 1 },
      { habitId: PODCASTS, label: 'Podcast', count: 2 },
    ])
  })

  it('orders timeline rows by performed date descending', () => {
    const timeline = buildEquivalentRecentActivityTimeline({
      habitId: PODCASTS,
      relationships: [equivalentRelationship(READING, PODCASTS)],
      logsByHabitId: new Map([
        [PODCASTS, [log('1', '2026-07-07'), log('2', '2026-07-11')]],
        [READING, [log('3', '2026-07-09')]],
      ]),
      habitNameById,
    })

    expect(timeline.map((row) => row.dateKey)).toEqual(['2026-07-11', '2026-07-09', '2026-07-07'])
  })

  it('does not duplicate rows when the same log id appears more than once', () => {
    const duplicate = log('dup', '2026-07-10')
    const timeline = buildEquivalentRecentActivityTimeline({
      habitId: PODCASTS,
      relationships: [],
      logsByHabitId: new Map([[PODCASTS, [duplicate, duplicate]]]),
      habitNameById,
    })

    expect(timeline[0]?.sourceChips).toEqual([{ habitId: PODCASTS, label: 'Podcast', count: 1 }])
  })

  it('excludes unrelated habit logs', () => {
    const timeline = buildEquivalentRecentActivityTimeline({
      habitId: PODCASTS,
      relationships: [equivalentRelationship(READING, PODCASTS)],
      logsByHabitId: new Map([
        [PODCASTS, [log('1', '2026-07-10')]],
        [READING, [log('2', '2026-07-09')]],
        [GYM, [log('3', '2026-07-08')]],
      ]),
      habitNameById,
    })

    expect(timeline.flatMap((row) => row.sourceChips.map((chip) => chip.habitId))).not.toContain(GYM)
  })

  it('handles missing equivalent habit logs gracefully', () => {
    const timeline = buildEquivalentRecentActivityTimeline({
      habitId: PODCASTS,
      relationships: [equivalentRelationship(READING, PODCASTS)],
      logsByHabitId: new Map([[PODCASTS, [log('1', '2026-07-10')]]]),
      habitNameById,
    })

    expect(timeline).toEqual([
      {
        dateKey: '2026-07-10',
        sourceChips: [{ habitId: PODCASTS, label: 'Podcast', count: 1 }],
      },
    ])
  })

  it('produces the reading/podcast acceptance example from both perspectives', () => {
    const relationships = [equivalentRelationship(READING, PODCASTS)]
    const logsByHabitId = new Map([
      [PODCASTS, [log('p1', '2026-07-10'), log('p2', '2026-07-07')]],
      [READING, [log('r1', '2026-07-09'), log('r2', '2026-07-07')]],
    ])

    const podcastView = buildEquivalentRecentActivityTimeline({
      habitId: PODCASTS,
      relationships,
      logsByHabitId,
      habitNameById,
    })
    const readingView = buildEquivalentRecentActivityTimeline({
      habitId: READING,
      relationships,
      logsByHabitId,
      habitNameById,
    })

    expect(podcastView).toEqual(readingView)
    expect(podcastView.map((row) => row.dateKey)).toEqual(['2026-07-10', '2026-07-09', '2026-07-07'])
    expect(podcastView[2]?.sourceChips).toEqual([
      { habitId: READING, label: 'Audiobook', count: 1 },
      { habitId: PODCASTS, label: 'Podcast', count: 1 },
    ])
  })
})

describe('resolveEquivalentActivityChipLabel', () => {
  it('maps portfolio names to short chip labels', () => {
    expect(resolveEquivalentActivityChipLabel('Podcasts')).toBe('Podcast')
    expect(resolveEquivalentActivityChipLabel('Reading / Audiobooks')).toBe('Audiobook')
  })
})
