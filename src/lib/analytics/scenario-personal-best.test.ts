import { describe, expect, it } from 'vitest'

import {
  computeScenarioPersonalBests,
  groupScenarioPersonalBests,
} from './personal-best'
import type { SessionRecord } from './types'
import { buildSessionRecord } from './test-fixtures'

const accuracyId = '11111111-1111-4111-8111-111111111111'
const scoreId = '22222222-2222-4222-8222-222222222222'
const missesId = '33333333-3333-4333-8333-333333333333'
const scenarioAId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const scenarioBId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'

function session(
  logId: string,
  date: string,
  scenarioId: string | null,
  scenarioName: string | null,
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

describe('computeScenarioPersonalBests', () => {
  it('returns an empty array when there are no sessions', () => {
    expect(computeScenarioPersonalBests([])).toEqual([])
  })

  it('computes separate bests per scenario for higher_better metrics', () => {
    const sessions = [
      session('log-a1', '2026-05-10', scenarioAId, 'Scenario A', [
        {
          metricId: scoreId,
          metricName: 'Score',
          unit: 'points',
          direction: 'higher_better',
          value: 8000,
        },
      ]),
      session('log-a2', '2026-05-12', scenarioAId, 'Scenario A', [
        {
          metricId: scoreId,
          metricName: 'Score',
          unit: 'points',
          direction: 'higher_better',
          value: 9100,
        },
      ]),
      session('log-b1', '2026-05-11', scenarioBId, 'Scenario B', [
        {
          metricId: scoreId,
          metricName: 'Score',
          unit: 'points',
          direction: 'higher_better',
          value: 8700,
        },
      ]),
    ]

    expect(computeScenarioPersonalBests(sessions)).toEqual([
      {
        scenarioId: scenarioAId,
        scenarioName: 'Scenario A',
        metricId: scoreId,
        metricName: 'Score',
        unit: 'points',
        direction: 'higher_better',
        value: 9100,
        date: '2026-05-12',
        logId: 'log-a2',
      },
      {
        scenarioId: scenarioBId,
        scenarioName: 'Scenario B',
        metricId: scoreId,
        metricName: 'Score',
        unit: 'points',
        direction: 'higher_better',
        value: 8700,
        date: '2026-05-11',
        logId: 'log-b1',
      },
    ])
  })

  it('computes separate bests per scenario for lower_better metrics', () => {
    const sessions = [
      session('log-a1', '2026-05-10', scenarioAId, 'Scenario A', [
        {
          metricId: missesId,
          metricName: 'Misses',
          unit: null,
          direction: 'lower_better',
          value: 12,
        },
      ]),
      session('log-a2', '2026-05-12', scenarioAId, 'Scenario A', [
        {
          metricId: missesId,
          metricName: 'Misses',
          unit: null,
          direction: 'lower_better',
          value: 9,
        },
      ]),
      session('log-b1', '2026-05-11', scenarioBId, 'Scenario B', [
        {
          metricId: missesId,
          metricName: 'Misses',
          unit: null,
          direction: 'lower_better',
          value: 7,
        },
      ]),
    ]

    expect(computeScenarioPersonalBests(sessions)).toEqual([
      {
        scenarioId: scenarioAId,
        scenarioName: 'Scenario A',
        metricId: missesId,
        metricName: 'Misses',
        unit: null,
        direction: 'lower_better',
        value: 9,
        date: '2026-05-12',
        logId: 'log-a2',
      },
      {
        scenarioId: scenarioBId,
        scenarioName: 'Scenario B',
        metricId: missesId,
        metricName: 'Misses',
        unit: null,
        direction: 'lower_better',
        value: 7,
        date: '2026-05-11',
        logId: 'log-b1',
      },
    ])
  })

  it('returns one best per metric within each scenario across multiple metrics', () => {
    const sessions = [
      session('log-a1', '2026-05-10', scenarioAId, 'Scenario A', [
        {
          metricId: accuracyId,
          metricName: 'Accuracy',
          unit: '%',
          direction: 'higher_better',
          value: 91,
        },
        {
          metricId: missesId,
          metricName: 'Misses',
          unit: null,
          direction: 'lower_better',
          value: 14,
        },
      ]),
      session('log-a2', '2026-05-12', scenarioAId, 'Scenario A', [
        {
          metricId: accuracyId,
          metricName: 'Accuracy',
          unit: '%',
          direction: 'higher_better',
          value: 93.5,
        },
        {
          metricId: missesId,
          metricName: 'Misses',
          unit: null,
          direction: 'lower_better',
          value: 10,
        },
      ]),
    ]

    expect(computeScenarioPersonalBests(sessions)).toEqual([
      {
        scenarioId: scenarioAId,
        scenarioName: 'Scenario A',
        metricId: accuracyId,
        metricName: 'Accuracy',
        unit: '%',
        direction: 'higher_better',
        value: 93.5,
        date: '2026-05-12',
        logId: 'log-a2',
      },
      {
        scenarioId: scenarioAId,
        scenarioName: 'Scenario A',
        metricId: missesId,
        metricName: 'Misses',
        unit: null,
        direction: 'lower_better',
        value: 10,
        date: '2026-05-12',
        logId: 'log-a2',
      },
    ])
  })

  it('prefers the later session when values tie within a scenario', () => {
    const sessions = [
      session('log-a1', '2026-05-10', scenarioAId, 'Scenario A', [
        {
          metricId: scoreId,
          metricName: 'Score',
          unit: 'points',
          direction: 'higher_better',
          value: 9000,
        },
      ]),
      session('log-a2', '2026-05-15', scenarioAId, 'Scenario A', [
        {
          metricId: scoreId,
          metricName: 'Score',
          unit: 'points',
          direction: 'higher_better',
          value: 9000,
        },
      ]),
    ]

    expect(computeScenarioPersonalBests(sessions)).toEqual([
      {
        scenarioId: scenarioAId,
        scenarioName: 'Scenario A',
        metricId: scoreId,
        metricName: 'Score',
        unit: 'points',
        direction: 'higher_better',
        value: 9000,
        date: '2026-05-15',
        logId: 'log-a2',
      },
    ])
  })

  it('skips sessions without scenario metadata', () => {
    const sessions = [
      session('log-a1', '2026-05-10', scenarioAId, 'Scenario A', [
        {
          metricId: scoreId,
          metricName: 'Score',
          unit: 'points',
          direction: 'higher_better',
          value: 8000,
        },
      ]),
      session('log-unknown', '2026-05-11', null, null, [
        {
          metricId: scoreId,
          metricName: 'Score',
          unit: 'points',
          direction: 'higher_better',
          value: 9900,
        },
      ]),
    ]

    expect(computeScenarioPersonalBests(sessions)).toEqual([
      {
        scenarioId: scenarioAId,
        scenarioName: 'Scenario A',
        metricId: scoreId,
        metricName: 'Score',
        unit: 'points',
        direction: 'higher_better',
        value: 8000,
        date: '2026-05-10',
        logId: 'log-a1',
      },
    ])
  })
})

describe('groupScenarioPersonalBests', () => {
  it('groups bests by scenario for display', () => {
    const bests = computeScenarioPersonalBests([
      session('log-a1', '2026-05-10', scenarioAId, 'Scenario A', [
        {
          metricId: accuracyId,
          metricName: 'Accuracy',
          unit: '%',
          direction: 'higher_better',
          value: 92,
        },
      ]),
      session('log-b1', '2026-05-11', scenarioBId, 'Scenario B', [
        {
          metricId: scoreId,
          metricName: 'Score',
          unit: 'points',
          direction: 'higher_better',
          value: 8700,
        },
      ]),
    ])

    expect(groupScenarioPersonalBests(bests)).toEqual([
      {
        scenarioId: scenarioAId,
        scenarioName: 'Scenario A',
        bests: [bests[0]],
      },
      {
        scenarioId: scenarioBId,
        scenarioName: 'Scenario B',
        bests: [bests[1]],
      },
    ])
  })
})
