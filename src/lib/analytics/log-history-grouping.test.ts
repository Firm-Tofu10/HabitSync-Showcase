import { describe, expect, it } from 'vitest'

import {
  formatSessionDayLabel,
  formatSessionMonthLabel,
  getScenarioGroupKey,
  getSessionDayKey,
  getSessionMonthKey,
  getSessionSortKey,
  groupLogsIntoScenarioHierarchy,
} from './log-history-grouping'
import type { LogDisplayRecord } from './types'

function log(overrides: Partial<LogDisplayRecord>): LogDisplayRecord {
  const performedAt =
    overrides.performedAt ??
    (overrides.date ? `${overrides.date}T12:00:00.000Z` : '2026-05-15T12:00:00.000Z')
  const date = overrides.date ?? performedAt.slice(0, 10)
  const {
    date: _overrideDate,
    performedAt: _overridePerformedAt,
    ...rest
  } = overrides

  return {
    logId: 'log-1',
    date,
    performedAt,
    loggedAt: overrides.loggedAt ?? performedAt,
    sessionTimestamp: overrides.sessionTimestamp ?? performedAt,
    scenarioId: 'scenario-a',
    scenarioName: 'Tile Frenzy Mini',
    source: 'kovaaks',
    isImported: true,
    score: 98,
    accuracy: 95,
    kills: 100,
    misses: 5,
    ...rest,
  }
}

describe('log history grouping helpers', () => {
  it('derives month and day keys from performed date', () => {
    const session = log({
      date: '2026-05-16',
      performedAt: '2026-05-16T02:15:51.000Z',
    })

    expect(getSessionMonthKey(session)).toBe('2026-05')
    expect(getSessionDayKey(session)).toBe('2026-05-16')
  })

  it('uses performed date when session timestamp differs from calendar day', () => {
    const session = log({
      date: '2026-04-27',
      performedAt: '2026-04-27T12:00:00.000Z',
      sessionTimestamp: null,
    })

    expect(getSessionMonthKey(session)).toBe('2026-04')
    expect(getSessionDayKey(session)).toBe('2026-04-27')
  })

  it('formats month and day labels', () => {
    expect(formatSessionMonthLabel('2026-05')).toContain('2026')
    expect(formatSessionDayLabel('2026-05-22')).toContain('2026')
  })

  it('uses scenario id for stable group keys', () => {
    expect(getScenarioGroupKey(log({ scenarioId: 'abc' }))).toBe('abc')
    expect(
      getScenarioGroupKey(
        log({ scenarioId: null, scenarioName: 'Manual Drill' })
      )
    ).toBe('name:Manual Drill')
  })

  it('sorts sessions newest performed activity first', () => {
    const older = log({
      logId: 'older',
      date: '2026-05-10',
      performedAt: '2026-05-10T10:00:00.000Z',
    })
    const newer = log({
      logId: 'newer',
      date: '2026-05-20',
      performedAt: '2026-05-20T10:00:00.000Z',
    })

    expect(getSessionSortKey(newer)).toBeGreaterThan(getSessionSortKey(older))
  })
})

describe('groupLogsIntoScenarioHierarchy', () => {
  it('groups sessions by scenario, month, and day', () => {
    const groups = groupLogsIntoScenarioHierarchy([
      log({
        logId: 'a1',
        scenarioId: 'scenario-a',
        scenarioName: 'Tile Frenzy Mini',
        date: '2026-05-22',
        performedAt: '2026-05-22T18:00:00.000Z',
      }),
      log({
        logId: 'a2',
        scenarioId: 'scenario-a',
        scenarioName: 'Tile Frenzy Mini',
        date: '2026-05-22',
        performedAt: '2026-05-22T12:00:00.000Z',
      }),
      log({
        logId: 'b1',
        scenarioId: 'scenario-b',
        scenarioName: 'Air Dodge',
        date: '2026-04-27',
        performedAt: '2026-04-27T10:00:00.000Z',
      }),
    ])

    expect(groups).toHaveLength(2)
    expect(groups[0].scenarioName).toBe('Tile Frenzy Mini')
    expect(groups[0].sessionCount).toBe(2)
    expect(groups[0].months[0].sessionCount).toBe(2)
    expect(groups[0].months[0].days[0].sessionCount).toBe(2)
    expect(groups[0].months[0].days[0].sessions[0].logId).toBe('a1')
  })

  it('sorts scenarios by most recently performed', () => {
    const groups = groupLogsIntoScenarioHierarchy([
      log({
        logId: 'old',
        scenarioId: 'old-scenario',
        scenarioName: 'Old Scenario',
        date: '2026-04-01',
        performedAt: '2026-04-01T10:00:00.000Z',
      }),
      log({
        logId: 'new',
        scenarioId: 'new-scenario',
        scenarioName: 'New Scenario',
        date: '2026-05-22',
        performedAt: '2026-05-22T10:00:00.000Z',
      }),
    ])

    expect(groups[0].scenarioName).toBe('New Scenario')
    expect(groups[1].scenarioName).toBe('Old Scenario')
  })

  it('sorts months and days newest first', () => {
    const groups = groupLogsIntoScenarioHierarchy([
      log({
        logId: 'apr',
        scenarioId: 'scenario-a',
        date: '2026-04-10',
        performedAt: '2026-04-10T10:00:00.000Z',
      }),
      log({
        logId: 'may',
        scenarioId: 'scenario-a',
        date: '2026-05-10',
        performedAt: '2026-05-10T10:00:00.000Z',
      }),
    ])

    expect(groups[0].months[0].monthKey).toBe('2026-05')
    expect(groups[0].months[1].monthKey).toBe('2026-04')
  })
})
