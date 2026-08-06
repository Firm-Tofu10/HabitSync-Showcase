import { describe, expect, it } from 'vitest'

import {
  buildSessionContextAnalytics,
  detectPracticeBlocks,
  PRACTICE_BLOCK_WINDOW_MINUTES,
} from './session-context'
import type { SessionRecord } from './types'
import { buildSessionRecord } from './test-fixtures'

const scoreId = '22222222-2222-4222-8222-222222222222'

function session(
  logId: string,
  date: string,
  sessionTimestamp: string | null,
  scenarioId: string | null,
  scenarioName: string | null,
  score: number
): SessionRecord {
  return buildSessionRecord({
    logId,
    date,
    sessionTimestamp,
    performedAt: sessionTimestamp ?? undefined,
    scenarioId,
    scenarioName,
    metrics: [
      {
        metricId: scoreId,
        metricName: 'Score',
        unit: 'points',
        direction: 'higher_better',
        value: score,
      },
    ],
  })
}

describe('detectPracticeBlocks', () => {
  it('groups same scenario attempts inside practice window', () => {
    const sessions = [
      session(
        'a1',
        '2026-06-01',
        '2026-06-01T10:00:00.000Z',
        'scenario-a',
        'Tile Frenzy Mini',
        82
      ),
      session(
        'a2',
        '2026-06-01',
        '2026-06-01T10:06:00.000Z',
        'scenario-a',
        'Tile Frenzy Mini',
        89
      ),
      session(
        'a3',
        '2026-06-01',
        '2026-06-01T10:12:00.000Z',
        'scenario-a',
        'Tile Frenzy Mini',
        96
      ),
    ]

    const blocks = detectPracticeBlocks(sessions)
    expect(blocks).toHaveLength(1)
    expect(blocks[0]?.sessionCount).toBe(3)
  })

  it('splits blocks when time gap exceeds window', () => {
    const sessions = [
      session(
        'b1',
        '2026-06-01',
        '2026-06-01T10:00:00.000Z',
        'scenario-a',
        'Tile Frenzy Mini',
        90
      ),
      session(
        'b2',
        '2026-06-01',
        '2026-06-01T10:40:00.000Z',
        'scenario-a',
        'Tile Frenzy Mini',
        93
      ),
    ]

    const blocks = detectPracticeBlocks(sessions, PRACTICE_BLOCK_WINDOW_MINUTES)
    expect(blocks).toHaveLength(2)
  })

  it('splits blocks for mixed scenarios even in same time window', () => {
    const sessions = [
      session(
        'c1',
        '2026-06-01',
        '2026-06-01T10:00:00.000Z',
        'scenario-a',
        'Tile Frenzy Mini',
        90
      ),
      session(
        'c2',
        '2026-06-01',
        '2026-06-01T10:05:00.000Z',
        'scenario-b',
        'Smoothbot Tracking',
        88
      ),
    ]

    const blocks = detectPracticeBlocks(sessions)
    expect(blocks).toHaveLength(2)
  })

  it('groups same-day date-only logs that share a performed-at instant', () => {
    const sessions = [
      session('d1', '2026-06-01', null, 'scenario-a', 'Tile Frenzy Mini', 80),
      session('d2', '2026-06-01', null, 'scenario-a', 'Tile Frenzy Mini', 84),
    ]

    const blocks = detectPracticeBlocks(sessions)
    expect(blocks).toHaveLength(1)
    expect(blocks[0]?.sessions).toHaveLength(2)
  })

  it('supports single-session blocks', () => {
    const sessions = [
      session(
        'e1',
        '2026-06-01',
        '2026-06-01T10:00:00.000Z',
        'scenario-a',
        'Tile Frenzy Mini',
        99
      ),
    ]

    const blocks = detectPracticeBlocks(sessions)
    expect(blocks).toHaveLength(1)
    expect(blocks[0]?.warmupProfile.warmupSessionCount).toBe(0)
    expect(blocks[0]?.fatigueProfile.fatigueDetected).toBe(false)
  })
})

describe('buildSessionContextAnalytics', () => {
  it('detects warm-up, peak, and fatigue profiles from a ramp-then-decline block', () => {
    const sessions = [
      session(
        'f1',
        '2026-06-01',
        '2026-06-01T10:00:00.000Z',
        'scenario-a',
        'Tile Frenzy Mini',
        82
      ),
      session(
        'f2',
        '2026-06-01',
        '2026-06-01T10:05:00.000Z',
        'scenario-a',
        'Tile Frenzy Mini',
        91
      ),
      session(
        'f3',
        '2026-06-01',
        '2026-06-01T10:10:00.000Z',
        'scenario-a',
        'Tile Frenzy Mini',
        104
      ),
      session(
        'f4',
        '2026-06-01',
        '2026-06-01T10:13:00.000Z',
        'scenario-a',
        'Tile Frenzy Mini',
        101
      ),
      session(
        'f5',
        '2026-06-01',
        '2026-06-01T10:16:00.000Z',
        'scenario-a',
        'Tile Frenzy Mini',
        95
      ),
    ]

    const analytics = buildSessionContextAnalytics(sessions)
    const block = analytics.practiceBlocks[0]

    expect(block?.warmupProfile.warmupSessionCount).toBeGreaterThanOrEqual(1)
    expect(block?.peakProfile.peakPositionInBlock).toBe(3)
    expect(block?.fatigueProfile.fatigueDetected).toBe(true)
    expect(block?.fatigueProfile.sessionsAfterPeak).toBe(2)
  })

  it('calculates consistency metrics for repeated attempts', () => {
    const sessions = [
      session(
        'g1',
        '2026-06-01',
        '2026-06-01T10:00:00.000Z',
        'scenario-a',
        'Tile Frenzy Mini',
        100
      ),
      session(
        'g2',
        '2026-06-01',
        '2026-06-01T10:03:00.000Z',
        'scenario-a',
        'Tile Frenzy Mini',
        101
      ),
      session(
        'g3',
        '2026-06-01',
        '2026-06-01T10:06:00.000Z',
        'scenario-a',
        'Tile Frenzy Mini',
        99
      ),
    ]

    const block = buildSessionContextAnalytics(sessions).practiceBlocks[0]
    expect(block?.consistencyProfile.standardDeviation).not.toBeNull()
    expect(block?.consistencyProfile.scoreSpread).toBe(2)
  })

  it('creates scenario and category signals with supplementary block form metrics', () => {
    const sessions = [
      session(
        'h1',
        '2026-06-01',
        '2026-06-01T10:00:00.000Z',
        'scenario-a',
        'Tile Frenzy Mini',
        90
      ),
      session(
        'h2',
        '2026-06-01',
        '2026-06-01T10:05:00.000Z',
        'scenario-a',
        'Tile Frenzy Mini',
        100
      ),
      session(
        'h3',
        '2026-06-01',
        '2026-06-01T10:22:00.000Z',
        'scenario-a',
        'Tile Frenzy Mini',
        95
      ),
      session(
        'h4',
        '2026-06-01',
        '2026-06-01T10:25:00.000Z',
        'scenario-a',
        'Tile Frenzy Mini',
        103
      ),
    ]

    const analytics = buildSessionContextAnalytics(sessions)
    expect(analytics.practiceBlocks).toHaveLength(2)
    expect(analytics.scenarioSignals).toHaveLength(1)
    expect(analytics.categorySignals.length).toBeGreaterThan(0)

    const scenarioSignal = analytics.scenarioSignals[0]
    expect(scenarioSignal?.blockPeakForm).not.toBeNull()
    expect(scenarioSignal?.blockAverageForm).not.toBeNull()
    expect(scenarioSignal?.firstAttemptForm).not.toBeNull()
  })

  it('returns empty structures when no valid scenario sessions exist', () => {
    const analytics = buildSessionContextAnalytics([
      session('i1', '2026-06-01', null, null, null, 100),
    ])
    expect(analytics.practiceBlocks).toEqual([])
    expect(analytics.scenarioSignals).toEqual([])
    expect(analytics.categorySignals).toEqual([])
  })
})
