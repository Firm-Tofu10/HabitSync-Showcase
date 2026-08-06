import { describe, expect, it } from 'vitest'

import { computePersonalBests, formatPersonalBestValue } from './personal-best'
import type { SessionRecord } from './types'
import { buildSessionRecord } from './test-fixtures'

const accuracyId = '11111111-1111-4111-8111-111111111111'
const scoreId = '22222222-2222-4222-8222-222222222222'
const missesId = '33333333-3333-4333-8333-333333333333'

function session(
  logId: string,
  date: string,
  scenarioId: string,
  scenarioName: string,
  metrics: SessionRecord['metrics']
): SessionRecord {
  return buildSessionRecord({
    logId,
    date,
    sessionTimestamp: null,
    scenarioId,
    scenarioName,
    metrics,
  })
}

describe('computePersonalBests', () => {
  it('returns an empty array when there are no sessions', () => {
    expect(computePersonalBests([])).toEqual([])
  })

  it('selects the maximum value for higher_better metrics', () => {
    const sessions = [
      session('log-1', '2026-05-10', 'scenario-a', 'Scenario A', [
        {
          metricId: scoreId,
          metricName: 'Score',
          unit: 'points',
          direction: 'higher_better',
          value: 8000,
        },
      ]),
      session('log-2', '2026-05-12', 'scenario-b', 'Scenario B', [
        {
          metricId: scoreId,
          metricName: 'Score',
          unit: 'points',
          direction: 'higher_better',
          value: 9200,
        },
      ]),
      session('log-3', '2026-05-15', 'scenario-c', 'Scenario C', [
        {
          metricId: scoreId,
          metricName: 'Score',
          unit: 'points',
          direction: 'higher_better',
          value: 8500,
        },
      ]),
    ]

    expect(computePersonalBests(sessions)).toEqual([
      {
        metricId: scoreId,
        metricName: 'Score',
        unit: 'points',
        direction: 'higher_better',
        value: 9200,
        date: '2026-05-12',
        scenarioName: 'Scenario B',
        logId: 'log-2',
      },
    ])
  })

  it('selects the minimum value for lower_better metrics', () => {
    const sessions = [
      session('log-1', '2026-05-10', 'scenario-a', 'Scenario A', [
        {
          metricId: missesId,
          metricName: 'Misses',
          unit: null,
          direction: 'lower_better',
          value: 12,
        },
      ]),
      session('log-2', '2026-05-12', 'scenario-b', 'Scenario B', [
        {
          metricId: missesId,
          metricName: 'Misses',
          unit: null,
          direction: 'lower_better',
          value: 8,
        },
      ]),
      session('log-3', '2026-05-15', 'scenario-c', 'Scenario C', [
        {
          metricId: missesId,
          metricName: 'Misses',
          unit: null,
          direction: 'lower_better',
          value: 10,
        },
      ]),
    ]

    expect(computePersonalBests(sessions)).toEqual([
      {
        metricId: missesId,
        metricName: 'Misses',
        unit: null,
        direction: 'lower_better',
        value: 8,
        date: '2026-05-12',
        scenarioName: 'Scenario B',
        logId: 'log-2',
      },
    ])
  })

  it('returns one personal best per metric across mixed sessions', () => {
    const sessions = [
      session('log-1', '2026-05-10', 'scenario-a', 'Scenario A', [
        {
          metricId: accuracyId,
          metricName: 'Accuracy',
          unit: '%',
          direction: 'higher_better',
          value: 91.5,
        },
        {
          metricId: missesId,
          metricName: 'Misses',
          unit: null,
          direction: 'lower_better',
          value: 15,
        },
      ]),
      session('log-2', '2026-05-12', 'scenario-b', 'Scenario B', [
        {
          metricId: accuracyId,
          metricName: 'Accuracy',
          unit: '%',
          direction: 'higher_better',
          value: 94.2,
        },
        {
          metricId: missesId,
          metricName: 'Misses',
          unit: null,
          direction: 'lower_better',
          value: 11,
        },
      ]),
    ]

    expect(computePersonalBests(sessions)).toEqual([
      {
        metricId: accuracyId,
        metricName: 'Accuracy',
        unit: '%',
        direction: 'higher_better',
        value: 94.2,
        date: '2026-05-12',
        scenarioName: 'Scenario B',
        logId: 'log-2',
      },
      {
        metricId: missesId,
        metricName: 'Misses',
        unit: null,
        direction: 'lower_better',
        value: 11,
        date: '2026-05-12',
        scenarioName: 'Scenario B',
        logId: 'log-2',
      },
    ])
  })

  it('prefers the later session when values tie', () => {
    const sessions = [
      session('log-1', '2026-05-10', 'scenario-a', 'Scenario A', [
        {
          metricId: scoreId,
          metricName: 'Score',
          unit: 'points',
          direction: 'higher_better',
          value: 9000,
        },
      ]),
      session('log-2', '2026-05-15', 'scenario-b', 'Scenario B', [
        {
          metricId: scoreId,
          metricName: 'Score',
          unit: 'points',
          direction: 'higher_better',
          value: 9000,
        },
      ]),
    ]

    expect(computePersonalBests(sessions)).toEqual([
      {
        metricId: scoreId,
        metricName: 'Score',
        unit: 'points',
        direction: 'higher_better',
        value: 9000,
        date: '2026-05-15',
        scenarioName: 'Scenario B',
        logId: 'log-2',
      },
    ])
  })

  it('prefers the later log id when values and dates tie', () => {
    const sessions = [
      session('log-a', '2026-05-10', 'scenario-a', 'Scenario A', [
        {
          metricId: scoreId,
          metricName: 'Score',
          unit: 'points',
          direction: 'higher_better',
          value: 9000,
        },
      ]),
      session('log-b', '2026-05-10', 'scenario-b', 'Scenario B', [
        {
          metricId: scoreId,
          metricName: 'Score',
          unit: 'points',
          direction: 'higher_better',
          value: 9000,
        },
      ]),
    ]

    expect(computePersonalBests(sessions)).toEqual([
      {
        metricId: scoreId,
        metricName: 'Score',
        unit: 'points',
        direction: 'higher_better',
        value: 9000,
        date: '2026-05-10',
        scenarioName: 'Scenario B',
        logId: 'log-b',
      },
    ])
  })

  it('ignores non-finite metric values', () => {
    const sessions = [
      session('log-1', '2026-05-10', 'scenario-a', 'Scenario A', [
        {
          metricId: scoreId,
          metricName: 'Score',
          unit: 'points',
          direction: 'higher_better',
          value: Number.NaN,
        },
      ]),
      session('log-2', '2026-05-12', 'scenario-b', 'Scenario B', [
        {
          metricId: scoreId,
          metricName: 'Score',
          unit: 'points',
          direction: 'higher_better',
          value: 7500,
        },
      ]),
    ]

    expect(computePersonalBests(sessions)).toEqual([
      {
        metricId: scoreId,
        metricName: 'Score',
        unit: 'points',
        direction: 'higher_better',
        value: 7500,
        date: '2026-05-12',
        scenarioName: 'Scenario B',
        logId: 'log-2',
      },
    ])
  })
})

describe('formatPersonalBestValue', () => {
  it('formats percent and unit values', () => {
    expect(
      formatPersonalBestValue({
        unit: '%',
        value: 94.2,
      })
    ).toBe('94.2%')

    expect(
      formatPersonalBestValue({
        unit: 'points',
        value: 9200,
      })
    ).toBe('9200 points')
  })
})
