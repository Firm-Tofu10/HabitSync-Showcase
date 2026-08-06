/**
 * Future archetype personalization interfaces — declarations only.
 */

import type { PersonalizationInputs } from './types'
import type { ActivityArchetypeId } from '@/lib/archetypes/types'

export type RunningPersonalizationTargets = {
  weeklyMileageKm: number | null
  easyPaceAdjustmentPercent: number | null
}

export interface RunningPersonalizationIntegration {
  readonly archetypeId: 'running'
  deriveTargets(inputs: PersonalizationInputs): RunningPersonalizationTargets
}

export type WeightliftingPersonalizationTargets = {
  weeklySessionTarget: number | null
  volumeMultiplier: number | null
}

export interface WeightliftingPersonalizationIntegration {
  readonly archetypeId: 'weightlifting'
  deriveTargets(inputs: PersonalizationInputs): WeightliftingPersonalizationTargets
}

export type NutritionPersonalizationTargets = {
  dailyCalorieTarget: number | null
  proteinGramsTarget: number | null
}

export interface NutritionPersonalizationIntegration {
  readonly archetypeId: 'custom'
  deriveTargets(inputs: PersonalizationInputs): NutritionPersonalizationTargets
}

export type SleepPersonalizationTargets = {
  targetBedtimeLocal: string | null
  targetSleepHours: number | null
}

export interface SleepPersonalizationIntegration {
  readonly archetypeId: 'custom'
  deriveTargets(inputs: PersonalizationInputs): SleepPersonalizationTargets
}

export type FuturePersonalizationIntegrations = {
  running?: RunningPersonalizationIntegration
  weightlifting?: WeightliftingPersonalizationIntegration
  nutrition?: NutritionPersonalizationIntegration
  sleep?: SleepPersonalizationIntegration
}

export type FutureArchetypePersonalizationMapping = {
  archetypeId: ActivityArchetypeId
  name: string
  requiredFields: Array<keyof import('@/lib/user-profile').UserProfile>
  description: string
}

export const FUTURE_PERSONALIZATION_MAPPINGS: FutureArchetypePersonalizationMapping[] = [
  {
    archetypeId: 'running',
    name: 'Running',
    requiredFields: ['weight', 'activityLevel', 'age'],
    description: 'Weekly mileage and pace targets from body weight and training load.',
  },
  {
    archetypeId: 'weightlifting',
    name: 'Weightlifting',
    requiredFields: ['weight', 'activityLevel', 'sex'],
    description: 'Session frequency and volume scaling from profile and recovery capacity.',
  },
  {
    archetypeId: 'custom',
    name: 'Nutrition',
    requiredFields: ['weight', 'height', 'age', 'sex', 'activityLevel'],
    description: 'Calorie and macro targets from anthropometrics and activity.',
  },
  {
    archetypeId: 'custom',
    name: 'Sleep',
    requiredFields: ['timezone', 'age', 'activityLevel'],
    description: 'Bedtime window and sleep duration from chronotype and load.',
  },
]
