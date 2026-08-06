import { describe, expect, it } from 'vitest'

import { evaluateExpectationStreak, evaluateExpectationWindows } from './expectation-streak'

describe('evaluateExpectationStreak — daily cadence', () => {
  it('counts consecutive satisfied daily windows, target 1', () => {
    const active = ['2026-07-10', '2026-07-11', '2026-07-12', '2026-07-13']
    const result = evaluateExpectationStreak(active, {
      referenceDate: '2026-07-13',
      frequency: 'daily',
      targetCount: 1,
    })
    expect(result.currentStreak).toBe(4)
    expect(result.longestStreak).toBe(4)
    expect(result.currentWindowSatisfied).toBe(true)
  })

  it('breaks the streak on a genuine gap day', () => {
    const active = ['2026-07-10', '2026-07-11', '2026-07-13']
    const result = evaluateExpectationStreak(active, {
      referenceDate: '2026-07-13',
      frequency: 'daily',
      targetCount: 1,
    })
    expect(result.currentStreak).toBe(1)
    expect(result.longestStreak).toBe(2)
  })

  it('preserves prior daily streak while today is still In Progress (not yet logged)', () => {
    const active = ['2026-07-20', '2026-07-21', '2026-07-22', '2026-07-23', '2026-07-24', '2026-07-25', '2026-07-26']
    const result = evaluateExpectationStreak(active, {
      referenceDate: '2026-07-27',
      frequency: 'daily',
      targetCount: 1,
    })
    expect(result.currentWindowSatisfied).toBe(false)
    expect(result.windows.at(-1)?.isOpen).toBe(true)
    expect(result.currentStreak).toBe(7)
    expect(result.longestStreak).toBe(7)
  })

  it('still breaks after a closed missed day once the next day begins', () => {
    const active = ['2026-07-20', '2026-07-21', '2026-07-22']
    const result = evaluateExpectationStreak(active, {
      referenceDate: '2026-07-24',
      frequency: 'daily',
      targetCount: 1,
    })
    // Jul 23 closed unsatisfied → streak broken; Jul 24 open unsatisfied is transparent.
    expect(result.currentStreak).toBe(0)
    expect(result.windows.at(-1)?.isOpen).toBe(true)
  })
})

describe('evaluateExpectationStreak — weekly cadence', () => {
  it('SQL Practice: 2 sessions/week satisfied in 3 consecutive weeks', () => {
    const active = [
      // Week of 2026-06-22 (Mon) – 2 sessions
      '2026-06-23',
      '2026-06-25',
      // Week of 2026-06-29 – 2 sessions
      '2026-06-30',
      '2026-07-02',
      // Week of 2026-07-06 – 2 sessions
      '2026-07-07',
      '2026-07-09',
    ]
    const result = evaluateExpectationStreak(active, {
      referenceDate: '2026-07-12', // Sunday, end of the third week
      frequency: 'weekly',
      targetCount: 2,
    })
    expect(result.currentStreak).toBe(3)
    expect(result.longestStreak).toBe(3)
  })

  it('SQL Practice: mid-week open window preserves prior satisfied weeks', () => {
    const active = [
      // Prior week satisfied (2 sessions)
      '2026-07-07',
      '2026-07-09',
      // Current week (starting 2026-07-13) still open — no sessions yet
    ]
    const result = evaluateExpectationStreak(active, {
      referenceDate: '2026-07-15', // Wednesday mid-week
      frequency: 'weekly',
      targetCount: 2,
    })
    expect(result.currentWindowSatisfied).toBe(false)
    expect(result.currentStreak).toBe(1)
    expect(result.windows.at(-1)?.isOpen).toBe(true)
  })

  it('preserves prior weekly streak on the last day of an open unsatisfied week', () => {
    const active = ['2026-07-07', '2026-07-09']
    const result = evaluateExpectationStreak(active, {
      referenceDate: '2026-07-19', // Sunday of the following week, still 0/2
      frequency: 'weekly',
      targetCount: 2,
    })
    expect(result.currentWindowSatisfied).toBe(false)
    expect(result.windows.at(-1)?.isOpen).toBe(true)
    expect(result.currentStreak).toBe(1)
  })

  it('partial completion does not satisfy the expectation (1 of 2 sessions)', () => {
    const active = ['2026-07-07'] // one session in the week of 2026-07-06
    const result = evaluateExpectationStreak(active, {
      referenceDate: '2026-07-09',
      frequency: 'weekly',
      targetCount: 2,
    })
    expect(result.currentWindowSatisfied).toBe(false)
    expect(result.currentWindowProgressCount).toBe(1)
    expect(result.currentStreak).toBe(0)
  })

  it('overachievement does not increase streak progression', () => {
    // 5 sessions in a week where only 2 are required — still exactly 1 window of progress.
    const overachieved = [
      '2026-07-06',
      '2026-07-07',
      '2026-07-08',
      '2026-07-09',
      '2026-07-10',
    ]
    const minimal = ['2026-07-06', '2026-07-07']

    const overResult = evaluateExpectationStreak(overachieved, {
      referenceDate: '2026-07-12',
      frequency: 'weekly',
      targetCount: 2,
    })
    const minimalResult = evaluateExpectationStreak(minimal, {
      referenceDate: '2026-07-12',
      frequency: 'weekly',
      targetCount: 2,
    })

    expect(overResult.currentStreak).toBe(minimalResult.currentStreak)
    expect(overResult.currentStreak).toBe(1)
  })

  it('Model A: satisfies immediately mid-week once the threshold is reached', () => {
    // Only Tuesday and Wednesday logged (week not yet over) — 2/2 already reached.
    const active = ['2026-07-06', '2026-07-07']
    const result = evaluateExpectationStreak(active, {
      referenceDate: '2026-07-07', // Tuesday — week still has days remaining
      frequency: 'weekly',
      targetCount: 2,
    })
    expect(result.currentWindowSatisfied).toBe(true)
    expect(result.currentStreak).toBe(1)
  })
})

describe('evaluateExpectationStreak — monthly cadence', () => {
  it('counts consecutive satisfied months, target 4 sessions/month', () => {
    const active = [
      '2026-05-02',
      '2026-05-10',
      '2026-05-18',
      '2026-05-26',
      '2026-06-02',
      '2026-06-10',
      '2026-06-18',
      '2026-06-26',
      '2026-07-02',
      '2026-07-10',
      '2026-07-18',
      '2026-07-26',
    ]
    const result = evaluateExpectationStreak(active, {
      referenceDate: '2026-07-31',
      frequency: 'monthly',
      targetCount: 4,
    })
    expect(result.currentStreak).toBe(3)
    expect(result.longestStreak).toBe(3)
  })

  it('a short month breaks the streak', () => {
    const active = [
      '2026-05-02',
      '2026-05-10',
      '2026-05-18',
      '2026-05-26',
      // June: only 2 sessions — below target of 4.
      '2026-06-02',
      '2026-06-10',
      '2026-07-02',
      '2026-07-10',
      '2026-07-18',
      '2026-07-26',
    ]
    const result = evaluateExpectationStreak(active, {
      referenceDate: '2026-07-31',
      frequency: 'monthly',
      targetCount: 4,
    })
    expect(result.currentStreak).toBe(1)
    expect(result.longestStreak).toBe(1)
  })
})

describe('evaluateExpectationStreak — vacation continuity (Contract C9)', () => {
  it('a vacation week is transparent — does not break or inflate the streak', () => {
    const active = [
      // Week 1 satisfied
      '2026-06-23',
      '2026-06-24',
      // Week 2 is vacation — no evidence at all
      // Week 3 satisfied
      '2026-07-07',
      '2026-07-08',
    ]
    const vacationDateKeys = ['2026-06-29', '2026-06-30', '2026-07-01', '2026-07-02']

    const result = evaluateExpectationStreak(active, {
      referenceDate: '2026-07-12',
      frequency: 'weekly',
      targetCount: 2,
      vacationDateKeys,
    })

    // 2 satisfied windows (week 1, week 3) — the vacation week is skipped, not
    // counted as satisfied, but also does not reset the streak to 0.
    expect(result.currentStreak).toBe(2)
    expect(result.vacationWindowsExcluded).toBe(1)
  })

  it('real evidence during a vacation window still counts as satisfied (vacation never hides genuine activity)', () => {
    const active = ['2026-06-23', '2026-06-24', '2026-06-30', '2026-07-01']
    const vacationDateKeys = ['2026-06-29', '2026-06-30', '2026-07-01', '2026-07-02']

    const result = evaluateExpectationStreak(active, {
      referenceDate: '2026-07-05',
      frequency: 'weekly',
      targetCount: 2,
      vacationDateKeys,
    })

    expect(result.currentStreak).toBe(2)
    expect(result.vacationWindowsExcluded).toBe(0)
  })

  it('a habit with only vacation days and zero real evidence has no streak to preserve', () => {
    const result = evaluateExpectationStreak([], {
      referenceDate: '2026-07-05',
      frequency: 'weekly',
      targetCount: 2,
      vacationDateKeys: ['2026-06-29', '2026-06-30'],
    })
    expect(result.currentStreak).toBe(0)
    expect(result.longestStreak).toBe(0)
  })

  it('a genuine unsatisfied window (not vacation) still breaks the streak', () => {
    const active = [
      '2026-06-23',
      '2026-06-24',
      // Week 2: no evidence and NOT marked vacation — a real miss.
      '2026-07-07',
      '2026-07-08',
    ]
    const result = evaluateExpectationStreak(active, {
      referenceDate: '2026-07-12',
      frequency: 'weekly',
      targetCount: 2,
    })
    expect(result.currentStreak).toBe(1)
    expect(result.longestStreak).toBe(1)
  })
})

describe('evaluateExpectationStreak — edge cases', () => {
  it('returns all zeros for empty input', () => {
    const result = evaluateExpectationStreak([], {
      referenceDate: '2026-07-12',
      frequency: 'weekly',
      targetCount: 2,
    })
    expect(result.currentStreak).toBe(0)
    expect(result.longestStreak).toBe(0)
    expect(result.currentWindowSatisfied).toBe(false)
    expect(result.windows).toEqual([])
  })

  it('is deterministic for identical inputs', () => {
    const active = ['2026-07-06', '2026-07-07', '2026-07-13', '2026-07-14']
    const options = {
      referenceDate: '2026-07-15',
      frequency: 'weekly' as const,
      targetCount: 2,
    }
    expect(evaluateExpectationStreak(active, options)).toEqual(
      evaluateExpectationStreak([...active].reverse(), options)
    )
  })

  it('ignores future-dated evidence relative to the reference date', () => {
    const active = ['2026-07-06', '2026-07-07', '2026-07-20']
    const result = evaluateExpectationStreak(active, {
      referenceDate: '2026-07-09',
      frequency: 'weekly',
      targetCount: 2,
    })
    expect(result.currentWindowProgressCount).toBe(2)
  })
})

describe('evaluateExpectationWindows', () => {
  it('exposes chronological per-window evaluations for explainability', () => {
    const active = ['2026-06-23', '2026-06-24', '2026-07-07']
    const windows = evaluateExpectationWindows(active, {
      referenceDate: '2026-07-08',
      frequency: 'weekly',
      targetCount: 2,
    })
    expect(windows.map((w) => w.status)).toEqual(['satisfied', 'unsatisfied', 'unsatisfied'])
    expect(windows[0]!.windowKey).toBe('2026-06-22')
  })
})
