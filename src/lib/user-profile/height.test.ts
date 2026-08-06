import { describe, expect, it } from 'vitest'

import {
  convertHeightForUnitChange,
  createInMemoryUserProfileStore,
  formatImperialHeightFieldValues,
  imperialHeightToInches,
  inchesToFeetInches,
  normalizeImperialHeightParts,
  parseImperialHeightFieldValues,
} from './index'

describe('height utilities', () => {
  it('converts common imperial heights', () => {
    expect(normalizeImperialHeightParts(5, 11)).toEqual({
      feet: 5,
      inches: 11,
      totalInches: 71,
    })
    expect(inchesToFeetInches(71)).toEqual({ feet: 5, inches: 11 })

    expect(normalizeImperialHeightParts(6, 2)).toEqual({
      feet: 6,
      inches: 2,
      totalInches: 74,
    })
    expect(inchesToFeetInches(74)).toEqual({ feet: 6, inches: 2 })

    expect(normalizeImperialHeightParts(5, 8)).toEqual({
      feet: 5,
      inches: 8,
      totalInches: 68,
    })
    expect(inchesToFeetInches(68)).toEqual({ feet: 5, inches: 8 })
  })

  it('normalizes inches greater than 11 into additional feet', () => {
    expect(normalizeImperialHeightParts(5, 12)).toEqual({
      feet: 6,
      inches: 0,
      totalInches: 72,
    })
    expect(normalizeImperialHeightParts(5, 13)).toEqual({
      feet: 6,
      inches: 1,
      totalInches: 73,
    })
  })

  it('parses independent feet and inch field values', () => {
    expect(parseImperialHeightFieldValues('5', '11')).toEqual({
      feet: 5,
      inches: 11,
      totalInches: 71,
    })
    expect(parseImperialHeightFieldValues('', '11')).toEqual({
      feet: 0,
      inches: 11,
      totalInches: 11,
    })
    expect(parseImperialHeightFieldValues('6', '2')).toEqual({
      feet: 6,
      inches: 2,
      totalInches: 74,
    })
  })

  it('formats stored total inches back into field values', () => {
    expect(formatImperialHeightFieldValues(71)).toEqual({
      feet: '5',
      inches: '11',
    })
    expect(formatImperialHeightFieldValues(undefined)).toEqual({
      feet: '',
      inches: '',
    })
  })

  it('converts height when switching unit systems', () => {
    const cm = 180
    const inches = convertHeightForUnitChange(cm, 'metric', 'imperial')
    expect(inches).toBeCloseTo(70.87, 1)

    const backToCm = convertHeightForUnitChange(inches, 'imperial', 'metric')
    expect(backToCm).toBeCloseTo(180, 0)
  })

  it('round-trips imperial height through profile store persistence', () => {
    const store = createInMemoryUserProfileStore({ preferredUnits: 'imperial' })

    const fiveEleven = imperialHeightToInches(5, 11)
    store.updateProfile({ height: fiveEleven })

    const persisted = store.getProfile()
    expect(persisted.height).toBe(71)
    expect(inchesToFeetInches(persisted.height!)).toEqual({ feet: 5, inches: 11 })

    store.updateProfile({ height: imperialHeightToInches(6, 2) })
    expect(inchesToFeetInches(store.getProfile().height!)).toEqual({ feet: 6, inches: 2 })

    store.updateProfile({ height: imperialHeightToInches(5, 8) })
    expect(inchesToFeetInches(store.getProfile().height!)).toEqual({ feet: 5, inches: 8 })
  })

  it('round-trips metric height through profile store persistence', () => {
    const store = createInMemoryUserProfileStore({ preferredUnits: 'metric' })
    store.updateProfile({ height: 180 })

    expect(store.getProfile().height).toBe(180)

    const asImperial = convertHeightForUnitChange(180, 'metric', 'imperial')!
    store.updateProfile({
      preferredUnits: 'imperial',
      height: asImperial,
    })

    const { feet, inches } = inchesToFeetInches(store.getProfile().height!)
    expect(feet).toBe(5)
    expect(inches).toBe(11)
  })
})
