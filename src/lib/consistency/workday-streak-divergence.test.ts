import { describe, expect, it } from 'vitest'

import { resolveExpectationWindowSpec } from '@/lib/consistency/adapters/expectation-window'
import { evaluateExpectationStreak } from '@/lib/consistency/expectation-streak'
import { resolveHabitExpectation } from '@/lib/habits/habit-expectation-defaults'

/**
 * Dogfood divergence: Pack Lunch vs On Time to Work.
 * Same workdays→weekly adapter path; different checkoff evidence on 2026-07-14.
 */
describe('workday opportunity streaks — Pack Lunch vs On Time evidence', () => {
  const packExpectation = resolveHabitExpectation(
    { portfolioCadence: { preset: 'workdays', daysPerWeek: 5 } },
    'Pack Lunch'
  )
  const onTimeExpectation = resolveHabitExpectation(
    { portfolioCadence: { preset: 'workdays', daysPerWeek: 5 } },
    'On Time to Work'
  )

  it('resolves identical workdays expectations and the same weekly window spec', () => {
    expect(packExpectation).toMatchObject({ frequency: 'workdays', targetCount: 5 })
    expect(onTimeExpectation).toMatchObject({ frequency: 'workdays', targetCount: 5 })
    expect(resolveExpectationWindowSpec(packExpectation, 'custom')).toEqual({
      frequency: 'weekly',
      targetCount: 5,
    })
    expect(resolveExpectationWindowSpec(onTimeExpectation, 'custom')).toEqual({
      frequency: 'weekly',
      targetCount: 5,
    })
  })

  it('diverges only when successful day evidence diverges (On Time Jul 14 no)', () => {
    // Week Mon 2026-07-13 .. Sun 2026-07-19
    // Pack Lunch: Jul 13–17 successful (5) → week satisfied
    // On Time: Jul 14 was explicit no → only 4 successful days → week missed
    const packDates = ['2026-07-13', '2026-07-14', '2026-07-15', '2026-07-16', '2026-07-17']
    const onTimeDates = ['2026-07-13', '2026-07-15', '2026-07-16', '2026-07-17']

    // Mid following week — current window open with 4/5 so far (Fri done, weekend open)
    const followingWeekPartial = [
      '2026-07-21',
      '2026-07-22',
      '2026-07-23',
      '2026-07-24',
    ]

    const pack = evaluateExpectationStreak([...packDates, ...followingWeekPartial], {
      referenceDate: '2026-07-24',
      frequency: 'weekly',
      targetCount: 5,
    })
    const onTime = evaluateExpectationStreak([...onTimeDates, ...followingWeekPartial], {
      referenceDate: '2026-07-24',
      frequency: 'weekly',
      targetCount: 5,
    })

    expect(pack.currentStreak).toBe(1)
    expect(onTime.currentStreak).toBe(0)
  })

  it('On Time live dogfood window: closed 4/5 weeks leave opportunity streak at 0', () => {
    // Successful dates only (Jul 14 explicit no excluded) through Mon 2026-07-27.
    const onTimeSuccessful = [
      '2026-07-13',
      '2026-07-15',
      '2026-07-16',
      '2026-07-17',
      '2026-07-21',
      '2026-07-22',
      '2026-07-23',
      '2026-07-24',
      '2026-07-27',
    ]
    const result = evaluateExpectationStreak(onTimeSuccessful, {
      referenceDate: '2026-07-28',
      frequency: 'weekly',
      targetCount: 5,
    })

    // Current week Jul 27–Aug 2: 1/5 open → transparent
    // Prior week Jul 20–26: 4/5 closed miss → breaks
    expect(result.currentWindowSatisfied).toBe(false)
    expect(result.windows.at(-1)?.isOpen).toBe(true)
    expect(result.currentStreak).toBe(0)
  })
})
