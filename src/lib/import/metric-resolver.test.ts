import { describe, expect, it, vi } from 'vitest'

import {
  findMissingRequiredMetrics,
  loadHabitMetrics,
  preflightHabitMetrics,
  resolveMetricValues,
} from './metric-resolver'

const habitId = '11111111-1111-4111-8111-111111111111'

function createMetricsCache(
  rows: Array<{ id: string; name: string }>
): Map<string, { id: string; name: string }> {
  return new Map(rows.map((row) => [row.name, row]))
}

describe('findMissingRequiredMetrics', () => {
  it('returns names absent from the cache', () => {
    const cache = createMetricsCache([
      { id: 'm1', name: 'Score' },
      { id: 'm2', name: 'Kills' },
    ])

    expect(findMissingRequiredMetrics(cache, ['Score', 'Accuracy'])).toEqual([
      'Accuracy',
    ])
  })
})

describe('loadHabitMetrics', () => {
  it('loads metrics into a name-keyed cache', async () => {
    const eq = vi.fn().mockResolvedValue({
      data: [
        { id: 'm1', name: 'Score' },
        { id: 'm2', name: 'Kills' },
      ],
      error: null,
    })
    const select = vi.fn().mockReturnValue({ eq })
    const from = vi.fn().mockReturnValue({ select })
    const supabase = { from } as never

    const cache = await loadHabitMetrics(supabase, habitId)

    expect(from).toHaveBeenCalledWith('metrics')
    expect(select).toHaveBeenCalledWith('id, name')
    expect(eq).toHaveBeenCalledWith('habit_id', habitId)
    expect(cache.get('Score')).toEqual({ id: 'm1', name: 'Score' })
  })

  it('throws when the query fails', async () => {
    const eq = vi.fn().mockResolvedValue({
      data: null,
      error: { message: 'permission denied' },
    })
    const select = vi.fn().mockReturnValue({ eq })
    const from = vi.fn().mockReturnValue({ select })
    const supabase = { from } as never

    await expect(loadHabitMetrics(supabase, habitId)).rejects.toThrow(
      'Failed to load habit metrics: permission denied'
    )
  })
})

describe('preflightHabitMetrics', () => {
  it('returns cache when all required metrics exist', async () => {
    const eq = vi.fn().mockResolvedValue({
      data: [
        { id: 'm1', name: 'Accuracy' },
        { id: 'm2', name: 'Score' },
        { id: 'm3', name: 'Kills' },
        { id: 'm4', name: 'Misses' },
      ],
      error: null,
    })
    const select = vi.fn().mockReturnValue({ eq })
    const from = vi.fn().mockReturnValue({ select })
    const supabase = { from } as never

    const result = await preflightHabitMetrics(supabase, habitId, [
      'Accuracy',
      'Score',
      'Kills',
      'Misses',
    ])

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.metricsCache.size).toBe(4)
  })

  it('returns missing required metrics without throwing', async () => {
    const eq = vi.fn().mockResolvedValue({
      data: [{ id: 'm1', name: 'Score' }],
      error: null,
    })
    const select = vi.fn().mockReturnValue({ eq })
    const from = vi.fn().mockReturnValue({ select })
    const supabase = { from } as never

    const result = await preflightHabitMetrics(supabase, habitId, [
      'Accuracy',
      'Score',
      'Kills',
      'Misses',
    ])

    expect(result).toEqual({
      ok: false,
      missingRequired: ['Accuracy', 'Kills', 'Misses'],
    })
  })
})

describe('resolveMetricValues', () => {
  const required = ['Accuracy', 'Score', 'Kills', 'Misses'] as const
  const cache = createMetricsCache([
    { id: 'm-acc', name: 'Accuracy' },
    { id: 'm-score', name: 'Score' },
    { id: 'm-kills', name: 'Kills' },
    { id: 'm-misses', name: 'Misses' },
    { id: 'm-targets', name: 'Targets' },
  ])

  it('maps metricValues to metric IDs', () => {
    const result = resolveMetricValues(
      cache,
      {
        Accuracy: 95.4248,
        Score: 139.320267,
        Kills: 146,
        Misses: 7,
      },
      required
    )

    expect(result).toEqual({
      ok: true,
      entries: [
        { metricId: 'm-acc', name: 'Accuracy', value: 95.4248 },
        { metricId: 'm-score', name: 'Score', value: 139.320267 },
        { metricId: 'm-kills', name: 'Kills', value: 146 },
        { metricId: 'm-misses', name: 'Misses', value: 7 },
      ],
      unmappedKeys: [],
    })
  })

  it('fails when required metrics are missing from the cache', () => {
    const sparseCache = createMetricsCache([{ id: 'm-score', name: 'Score' }])

    const result = resolveMetricValues(
      sparseCache,
      { Score: 100 },
      required
    )

    expect(result).toEqual({
      ok: false,
      missingRequired: ['Accuracy', 'Kills', 'Misses'],
    })
  })

  it('reports unmapped keys without failing when required metrics exist', () => {
    const result = resolveMetricValues(
      cache,
      {
        Accuracy: 90,
        Score: 100,
        Kills: 50,
        Misses: 5,
        FutureMetric: 123,
      },
      required
    )

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.unmappedKeys).toEqual(['FutureMetric'])
    expect(result.entries).toHaveLength(4)
  })
})
