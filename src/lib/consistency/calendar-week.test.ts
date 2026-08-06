import { describe, expect, it } from 'vitest'

import {
  filterDatesInCalendarWeek,
  getCalendarWeekRange,
  isDateInCalendarWeek,
} from './calendar-week'

describe('calendar week helpers', () => {
  it('uses week start through reference date for the current week', () => {
    // 2026-07-06 is a Monday — week start equals the reference date
    expect(getCalendarWeekRange('2026-07-06')).toEqual({
      weekStart: '2026-07-06',
      weekEnd: '2026-07-06',
    })
  })

  it('resets weekly totals at the start of a new calendar week', () => {
    const priorWeekSession = '2026-07-05'
    const newWeekReference = '2026-07-06'

    expect(isDateInCalendarWeek(priorWeekSession, newWeekReference)).toBe(false)
    expect(
      filterDatesInCalendarWeek(
        [priorWeekSession, newWeekReference],
        newWeekReference
      )
    ).toEqual([newWeekReference])
  })

  it('keeps prior-week sessions out of the new week window', () => {
    const dates = ['2026-06-28', '2026-06-29', '2026-07-05', '2026-07-06']
    expect(filterDatesInCalendarWeek(dates, '2026-07-06')).toEqual([
      '2026-07-06',
    ])
  })

  it('includes all days from week start through reference date mid-week', () => {
    // 2026-07-08 is Wednesday of the same week as 2026-07-06 Monday start
    expect(filterDatesInCalendarWeek(
      ['2026-07-05', '2026-07-06', '2026-07-07', '2026-07-08'],
      '2026-07-08'
    )).toEqual(['2026-07-06', '2026-07-07', '2026-07-08'])
  })
})
