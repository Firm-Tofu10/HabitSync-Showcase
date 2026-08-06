import type { UserProfile } from '@/lib/user-profile'

import type { PersonalizationInputs } from './types'

const KG_TO_LBS = 2.20462
const CM_TO_IN = 0.393701

function toWeightKg(profile: UserProfile): number | null {
  if (profile.weight === undefined || profile.weight <= 0) {
    return null
  }
  return profile.preferredUnits === 'imperial'
    ? profile.weight / KG_TO_LBS
    : profile.weight
}

function toWeightLbs(profile: UserProfile): number | null {
  if (profile.weight === undefined || profile.weight <= 0) {
    return null
  }
  return profile.preferredUnits === 'imperial'
    ? profile.weight
    : profile.weight * KG_TO_LBS
}

function toHeightCm(profile: UserProfile): number | null {
  if (profile.height === undefined || profile.height <= 0) {
    return null
  }
  return profile.preferredUnits === 'imperial'
    ? profile.height / CM_TO_IN
    : profile.height
}

function toHeightIn(profile: UserProfile): number | null {
  if (profile.height === undefined || profile.height <= 0) {
    return null
  }
  return profile.preferredUnits === 'imperial'
    ? profile.height
    : profile.height * CM_TO_IN
}

export function buildPersonalizationInputs(profile: UserProfile): PersonalizationInputs {
  return {
    age: profile.age ?? null,
    sex: profile.sex ?? null,
    heightCm: toHeightCm(profile),
    heightIn: toHeightIn(profile),
    weightKg: toWeightKg(profile),
    weightLbs: toWeightLbs(profile),
    activityLevel: profile.activityLevel ?? null,
    timezone: profile.timezone ?? null,
    preferredUnits: profile.preferredUnits,
    bodyFatPercent: profile.bodyFatPercent ?? null,
    leanMass: profile.leanMass ?? null,
    altitude: profile.altitude ?? null,
    climate: profile.climate ?? null,
    humidity: profile.humidity ?? null,
    averageWorkoutDurationMinutes: profile.averageWorkoutDurationMinutes ?? null,
  }
}
