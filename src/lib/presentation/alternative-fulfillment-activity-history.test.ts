import { describe, expect, it } from 'vitest'

import { buildLogDisplayRecord } from '@/lib/analytics/test-fixtures'
import { CHECKOFF_COMPLETION_OUTCOME_KEY } from '@/lib/habits/checkoff-completion-outcome'

import { buildAlternativeFulfillmentActivityHistory } from './alternative-fulfillment-activity-history'

function yesLog(date: string, logId = `yes-${date}`) {
  return buildLogDisplayRecord({
    logId,
    date,
    metadata: { [CHECKOFF_COMPLETION_OUTCOME_KEY]: 'yes' },
  })
}

function noLog(date: string, logId = `no-${date}`) {
  return buildLogDisplayRecord({
    logId,
    date,
    metadata: { [CHECKOFF_COMPLETION_OUTCOME_KEY]: 'no' },
  })
}

describe('buildAlternativeFulfillmentActivityHistory', () => {
  it('returns null without members', () => {
    expect(
      buildAlternativeFulfillmentActivityHistory({
        members: [],
        logsByHabitId: new Map(),
        referenceDate: '2026-07-25',
      })
    ).toBeNull()
  })

  it('builds solo Yes/No timeline, weekly successful totals, and consistency calendar', () => {
    const habitId = 'on-time'
    const logsByHabitId = new Map([
      [
        habitId,
        [
          yesLog('2026-07-13', 'ot-13'),
          noLog('2026-07-14', 'ot-14'),
          yesLog('2026-07-15', 'ot-15'),
          yesLog('2026-07-21', 'ot-21'),
        ],
      ],
    ])

    const history = buildAlternativeFulfillmentActivityHistory({
      members: [{ habitId, habitName: 'On Time to Work' }],
      logsByHabitId,
      referenceDate: '2026-07-25',
      weeks: 4,
    })

    expect(history).not.toBeNull()
    expect(history!.activityTimeline.title).toBe('Activity Timeline')
    expect(history!.activityTimeline.lines.map((line) => line.id)).toEqual([
      'checkoff-yes',
      'checkoff-no',
    ])
    const yesLine = history!.activityTimeline.lines.find((line) => line.id === 'checkoff-yes')!
    const noLine = history!.activityTimeline.lines.find((line) => line.id === 'checkoff-no')!
    expect(yesLine.points.find((point) => point.x === '2026-07-13')?.y).toBe(1)
    expect(yesLine.points.find((point) => point.x === '2026-07-14')?.y).toBe(0)
    expect(noLine.points.find((point) => point.x === '2026-07-14')?.y).toBe(1)
    expect(history!.weeklyActivity.title).toBe('Weekly Activity')
    expect(history!.consistencyCalendar.title).toBe('Consistency Calendar')
    expect(
      history!.consistencyCalendar.cells.find((cell) => cell.label === '2026-07-14')?.value ?? 0
    ).toBe(0)
    expect(
      history!.consistencyCalendar.cells.find((cell) => cell.label === '2026-07-13')?.value
    ).toBe(1)
  })

  it('builds multi-habit daily timeline, weekly totals, and pooled calendar', () => {
    const readingId = 'reading'
    const podcastsId = 'podcasts'
    const logsByHabitId = new Map([
      [
        readingId,
        [
          yesLog('2026-07-07', 'r-07'),
          yesLog('2026-07-14', 'r-14'),
          yesLog('2026-07-21', 'r-21'),
          noLog('2026-07-22', 'r-22'),
        ],
      ],
      [
        podcastsId,
        [
          yesLog('2026-07-07', 'p-07'),
          yesLog('2026-07-10', 'p-10'),
          yesLog('2026-07-13', 'p-13'),
        ],
      ],
    ])

    const history = buildAlternativeFulfillmentActivityHistory({
      members: [
        { habitId: readingId, habitName: 'Reading / Audiobooks' },
        { habitId: podcastsId, habitName: 'Podcasts' },
      ],
      logsByHabitId,
      referenceDate: '2026-07-25',
      weeks: 4,
      clusterLabel: 'Reading / Audiobooks + Podcasts',
    })

    expect(history).not.toBeNull()
    expect(history!.activityTimeline.kind).toBe('trend_series')
    expect(history!.activityTimeline.lines).toHaveLength(2)
    expect(history!.activityTimeline.empty).toBe(false)

    const readingLine = history!.activityTimeline.lines.find(
      (line) => line.id === readingId
    )!
    const podcastsLine = history!.activityTimeline.lines.find(
      (line) => line.id === podcastsId
    )!
    expect(readingLine.points.find((point) => point.x === '2026-07-21')?.y).toBe(1)
    expect(readingLine.points.find((point) => point.x === '2026-07-22')?.y).toBe(0)
    expect(podcastsLine.points.find((point) => point.x === '2026-07-07')?.y).toBe(1)
    expect(podcastsLine.points.find((point) => point.x === '2026-07-08')?.y).toBe(0)

    // Same day both habits → both lines non-zero (mixed activity).
    expect(readingLine.points.find((point) => point.x === '2026-07-07')?.y).toBe(1)
    expect(podcastsLine.points.find((point) => point.x === '2026-07-07')?.y).toBe(1)

    expect(history!.weeklyActivity.lines).toHaveLength(2)
    const readingWeek = history!.weeklyActivity.lines.find((line) => line.id === readingId)!
    expect(readingWeek.points.find((point) => point.x === '2026-07-06')?.y).toBe(1)
    expect(readingWeek.points.find((point) => point.x === '2026-07-13')?.y).toBe(1)
    expect(readingWeek.points.find((point) => point.x === '2026-07-20')?.y).toBe(1)

    expect(history!.consistencyCalendar.kind).toBe('heatmap_series')
    expect(history!.consistencyCalendar.empty).toBe(false)
    const bothDay = history!.consistencyCalendar.cells.find(
      (cell) => cell.label === '2026-07-07'
    )
    expect(bothDay?.value).toBe(2)
  })
})
