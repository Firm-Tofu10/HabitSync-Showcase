import { describe, expect, it, vi } from 'vitest'

import {
  createScenarioCache,
  normalizeScenarioName,
  resolveScenario,
  scenarioCacheKey,
} from './scenario-resolver'

const habitId = '11111111-1111-4111-8111-111111111111'

describe('normalizeScenarioName', () => {
  it('trims and collapses whitespace', () => {
    expect(normalizeScenarioName('  1wall6targets  TE  ')).toBe(
      '1wall6targets TE'
    )
  })
})

describe('scenarioCacheKey', () => {
  it('lowercases the normalized name', () => {
    expect(scenarioCacheKey('1Wall6Targets TE')).toBe('1wall6targets te')
  })
})

describe('resolveScenario', () => {
  it('throws when scenarioName is empty after normalization', async () => {
    const supabase = { from: vi.fn() } as never
    const cache = createScenarioCache()

    await expect(resolveScenario(supabase, habitId, '   ', cache)).rejects.toThrow(
      'scenarioName must not be empty'
    )
  })

  it('returns a cached scenario without querying again', async () => {
    const from = vi.fn()
    const supabase = { from } as never
    const cache = createScenarioCache()
    cache.set(scenarioCacheKey('1wall6targets TE'), {
      scenarioId: 'scenario-1',
      resolvedName: '1wall6targets TE',
    })

    const result = await resolveScenario(
      supabase,
      habitId,
      '1wall6targets TE',
      cache
    )

    expect(result).toEqual({
      scenarioId: 'scenario-1',
      created: false,
      resolvedName: '1wall6targets TE',
    })
    expect(from).not.toHaveBeenCalled()
  })

  it('returns an existing scenario from the database', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({
      data: { id: 'scenario-existing', name: 'Air Dodge' },
      error: null,
    })
    const eqName = vi.fn().mockReturnValue({ maybeSingle })
    const eqHabitId = vi.fn().mockReturnValue({ eq: eqName })
    const select = vi.fn().mockReturnValue({ eq: eqHabitId })
    const from = vi.fn().mockReturnValue({ select })
    const supabase = { from } as never
    const cache = createScenarioCache()

    const result = await resolveScenario(supabase, habitId, 'Air Dodge', cache)

    expect(result).toEqual({
      scenarioId: 'scenario-existing',
      created: false,
      resolvedName: 'Air Dodge',
    })
    expect(cache.get(scenarioCacheKey('Air Dodge'))).toEqual({
      scenarioId: 'scenario-existing',
      resolvedName: 'Air Dodge',
    })
  })

  it('creates a scenario when none exists', async () => {
    const selectMaybeSingle = vi.fn().mockResolvedValue({ data: null, error: null })
    const selectEqName = vi.fn().mockReturnValue({ maybeSingle: selectMaybeSingle })
    const selectEqHabitId = vi.fn().mockReturnValue({ eq: selectEqName })
    const select = vi.fn().mockReturnValue({ eq: selectEqHabitId })

    const insertSingle = vi.fn().mockResolvedValue({
      data: { id: 'scenario-new', name: 'Tile Frenzy Mini' },
      error: null,
    })
    const insertSelect = vi.fn().mockReturnValue({ single: insertSingle })
    const insert = vi.fn().mockReturnValue({ select: insertSelect })

    const from = vi
      .fn()
      .mockReturnValueOnce({ select })
      .mockReturnValueOnce({ insert })
    const supabase = { from } as never
    const cache = createScenarioCache()

    const result = await resolveScenario(
      supabase,
      habitId,
      '  Tile   Frenzy Mini ',
      cache
    )

    expect(insert).toHaveBeenCalledWith({
      habit_id: habitId,
      name: 'Tile Frenzy Mini',
    })
    expect(result).toEqual({
      scenarioId: 'scenario-new',
      created: true,
      resolvedName: 'Tile Frenzy Mini',
    })
  })

  it('re-selects after a unique violation race on insert', async () => {
    const firstSelect = vi.fn().mockResolvedValue({ data: null, error: null })
    const racedSelect = vi.fn().mockResolvedValue({
      data: { id: 'scenario-raced', name: 'Reflex Flick - Fair' },
      error: null,
    })
    const eqName = vi
      .fn()
      .mockReturnValueOnce({ maybeSingle: firstSelect })
      .mockReturnValueOnce({ maybeSingle: racedSelect })
    const eqHabitId = vi.fn().mockReturnValue({ eq: eqName })
    const select = vi.fn().mockReturnValue({ eq: eqHabitId })

    const insertSingle = vi.fn().mockResolvedValue({
      data: null,
      error: { code: '23505', message: 'duplicate key value' },
    })
    const insertSelect = vi.fn().mockReturnValue({ single: insertSingle })
    const insert = vi.fn().mockReturnValue({ select: insertSelect })

    const from = vi
      .fn()
      .mockReturnValueOnce({ select })
      .mockReturnValueOnce({ insert })
      .mockReturnValueOnce({ select })
    const supabase = { from } as never
    const cache = createScenarioCache()

    const result = await resolveScenario(
      supabase,
      habitId,
      'Reflex Flick - Fair',
      cache
    )

    expect(result).toEqual({
      scenarioId: 'scenario-raced',
      created: false,
      resolvedName: 'Reflex Flick - Fair',
    })
  })

  it('throws when select fails', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({
      data: null,
      error: { message: 'permission denied' },
    })
    const eqName = vi.fn().mockReturnValue({ maybeSingle })
    const eqHabitId = vi.fn().mockReturnValue({ eq: eqName })
    const select = vi.fn().mockReturnValue({ eq: eqHabitId })
    const from = vi.fn().mockReturnValue({ select })
    const supabase = { from } as never

    await expect(
      resolveScenario(supabase, habitId, 'Air Dodge', createScenarioCache())
    ).rejects.toThrow('Failed to load scenario: permission denied')
  })

  it('throws when insert fails with a non-unique error', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null })
    const eqName = vi.fn().mockReturnValue({ maybeSingle })
    const eqHabitId = vi.fn().mockReturnValue({ eq: eqName })
    const select = vi.fn().mockReturnValue({ eq: eqHabitId })

    const insertSingle = vi.fn().mockResolvedValue({
      data: null,
      error: { code: '42501', message: 'permission denied' },
    })
    const insertSelect = vi.fn().mockReturnValue({ single: insertSingle })
    const insert = vi.fn().mockReturnValue({ select: insertSelect })

    const from = vi
      .fn()
      .mockReturnValueOnce({ select })
      .mockReturnValueOnce({ insert })
    const supabase = { from } as never

    await expect(
      resolveScenario(supabase, habitId, 'Air Dodge', createScenarioCache())
    ).rejects.toThrow('Failed to create scenario: permission denied')
  })
})
