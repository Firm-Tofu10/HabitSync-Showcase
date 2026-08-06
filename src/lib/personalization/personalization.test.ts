import { describe, expect, it } from 'vitest'

import { DEFAULT_DAILY_GOAL_OZ } from '@/lib/water-intake/constants'
import {
  DEFAULT_USER_PROFILE,
  imperialHeightToInches,
  inchesToFeetInches,
} from '@/lib/user-profile'

import {
  buildPersonalizationContext,
  buildPersonalizationInputs,
  buildPersonalizedHydrationTarget,
  buildProfileStatusMessages,
  computeProfileCompleteness,
  getArchetypePersonalizationSlice,
  mapPersonalizationToHydrationInput,
} from './index'
import { FUTURE_ADVANCED_PROFILE_CONSUMPTION } from './future-advanced-profile-extensions'
import { FUTURE_PERSONALIZATION_MAPPINGS } from './future-extensions'

describe('profile completeness', () => {
  it('starts incomplete with defaults only', () => {
    const completeness = computeProfileCompleteness(DEFAULT_USER_PROFILE)

    expect(completeness.basicPercentComplete).toBeLessThan(100)
    expect(completeness.percentComplete).toBe(completeness.basicPercentComplete)
    expect(completeness.basicMissingFields).toContain('weight')
    expect(completeness.basicMissingFields).toContain('height')
    expect(completeness.isPersonalizationReady).toBe(false)
    expect(completeness.advancedPercentComplete).toBeNull()
  })

  it('marks personalization ready when core fields are present', () => {
    const completeness = computeProfileCompleteness({
      preferredUnits: 'metric',
      weight: 75,
      activityLevel: 'moderate',
    })

    expect(completeness.coreFieldsComplete).toBe(true)
    expect(completeness.isPersonalizationReady).toBe(true)
    expect(completeness.basicMissingFields).not.toContain('weight')
  })

  it('counts height toward basic profile completion', () => {
    const withoutHeight = computeProfileCompleteness({
      preferredUnits: 'metric',
      weight: 75,
      age: 30,
      sex: 'male',
      activityLevel: 'moderate',
      timezone: 'UTC',
    })

    const withHeight = computeProfileCompleteness({
      preferredUnits: 'metric',
      weight: 75,
      height: 180,
      age: 30,
      sex: 'male',
      activityLevel: 'moderate',
      timezone: 'UTC',
    })

    expect(withoutHeight.basicMissingFields).toContain('height')
    expect(withHeight.basicMissingFields).not.toContain('height')
    expect(withHeight.basicPercentComplete).toBeGreaterThan(withoutHeight.basicPercentComplete)
  })

  it('tracks advanced fields separately without reducing basic completion', () => {
    const basicComplete = {
      preferredUnits: 'metric' as const,
      weight: 75,
      height: 180,
      age: 30,
      sex: 'male' as const,
      activityLevel: 'moderate' as const,
      timezone: 'UTC',
      advancedProfileEnabled: true,
    }

    const withAdvancedPartial = computeProfileCompleteness({
      ...basicComplete,
      bodyFatPercent: 18,
    })

    const fullyBasic = computeProfileCompleteness(basicComplete)

    expect(withAdvancedPartial.basicPercentComplete).toBe(fullyBasic.basicPercentComplete)
    expect(withAdvancedPartial.basicPercentComplete).toBe(100)
    expect(withAdvancedPartial.advancedPercentComplete).toBeLessThan(100)
    expect(withAdvancedPartial.advancedMissingFields.length).toBeGreaterThan(0)
  })

  it('builds status messages for profile milestones', () => {
    const completeness = computeProfileCompleteness({
      preferredUnits: 'metric',
      weight: 75,
      height: 180,
      age: 30,
      sex: 'male',
      activityLevel: 'moderate',
      timezone: 'UTC',
      advancedProfileEnabled: true,
    })

    const messages = buildProfileStatusMessages(completeness)
    expect(messages).toContain('Basic Profile Complete')
    expect(messages).toContain('Personalization Ready')
    expect(messages).toContain('Advanced Profile Enabled')
  })
})

describe('personalization inputs', () => {
  it('normalizes imperial weight to lbs and kg', () => {
    const inputs = buildPersonalizationInputs({
      preferredUnits: 'imperial',
      weight: 180,
      height: imperialHeightToInches(5, 11),
      activityLevel: 'high',
    })

    expect(inputs.weightLbs).toBe(180)
    expect(inputs.weightKg).toBeCloseTo(81.6, 0)
    expect(inputs.heightIn).toBe(71)
    expect(inputs.heightCm).toBeCloseTo(180.3, 0)
    expect(inputs.activityLevel).toBe('high')
  })

  it('normalizes metric height and weight', () => {
    const inputs = buildPersonalizationInputs({
      preferredUnits: 'metric',
      weight: 80,
      height: 182,
    })

    expect(inputs.weightKg).toBe(80)
    expect(inputs.heightCm).toBe(182)
    expect(inputs.heightIn).toBeCloseTo(71.7, 0)
  })

  it('includes advanced fields in inputs without using them in calculations', () => {
    const inputs = buildPersonalizationInputs({
      preferredUnits: 'metric',
      weight: 80,
      bodyFatPercent: 15,
      climate: 'hot',
      humidity: 'high',
      averageWorkoutDurationMinutes: 60,
    })

    expect(inputs.bodyFatPercent).toBe(15)
    expect(inputs.climate).toBe('hot')
    expect(inputs.averageWorkoutDurationMinutes).toBe(60)
  })
})

describe('personalization context generation', () => {
  it('builds platform context with archetype slices', () => {
    const context = buildPersonalizationContext({
      preferredUnits: 'imperial',
      weight: 180,
      height: imperialHeightToInches(6, 0),
      activityLevel: 'moderate',
      age: 28,
      sex: 'male',
      timezone: 'America/Chicago',
    })

    expect(context.completeness.isPersonalizationReady).toBe(true)
    expect(context.statusMessages).toContain('Personalization Ready')
    expect(context.archetypes.water_intake.readiness).toBe('ready')
    expect(context.inputs.weightLbs).toBe(180)
  })
})

describe('hydration target calculation via personalization', () => {
  it('falls back to defaults without profile weight', () => {
    const target = buildPersonalizedHydrationTarget(DEFAULT_USER_PROFILE)
    expect(target.recommendedDailyOz).toBe(DEFAULT_DAILY_GOAL_OZ)
    expect(target.profileApplied).toBe(false)
  })

  it('uses weight and activity level through existing calculator only', () => {
    const target = buildPersonalizedHydrationTarget({
      preferredUnits: 'imperial',
      weight: 180,
      activityLevel: 'high',
      climate: 'hot',
      bodyFatPercent: 20,
    })

    expect(target.profileApplied).toBe(true)
    expect(target.recommendedDailyOz).toBeGreaterThan(DEFAULT_DAILY_GOAL_OZ)

    const mapped = mapPersonalizationToHydrationInput(
      buildPersonalizationInputs({
        preferredUnits: 'imperial',
        weight: 180,
        activityLevel: 'high',
        climate: 'hot',
      })
    )
    expect(mapped.weightLbs).toBe(180)
    expect(mapped.activityLevel).toBe('high')
    expect(mapped.climate).toBeUndefined()
  })
})

describe('height helpers', () => {
  it('converts feet and inches to stored inches', () => {
    expect(imperialHeightToInches(5, 11)).toBe(71)
    expect(inchesToFeetInches(71)).toEqual({ feet: 5, inches: 11 })
  })
})

describe('archetype integration', () => {
  it('returns water hydration target on archetype slice', () => {
    const context = buildPersonalizationContext({
      preferredUnits: 'imperial',
      weight: 160,
      activityLevel: 'moderate',
    })

    const slice = getArchetypePersonalizationSlice(context, 'water_intake')
    expect(slice?.hydrationTarget?.profileApplied).toBe(true)
  })

  it('documents future advanced profile consumption paths', () => {
    expect(FUTURE_ADVANCED_PROFILE_CONSUMPTION.some((entry) => entry.archetype === 'Water Intake')).toBe(
      true
    )
    expect(FUTURE_PERSONALIZATION_MAPPINGS.length).toBeGreaterThanOrEqual(4)
  })
})
