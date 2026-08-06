import type { HydrationTargetProfile } from '@/lib/water-intake/hydration-target'
import type {
  ActivityLevel,
  PreferredUnits,
  ProfileClimate,
  ProfileHumidity,
  UserProfile,
  UserSex,
} from '@/lib/user-profile'

import type { ActivityArchetypeId } from '@/lib/archetypes/types'

export type ProfileFieldKey = keyof UserProfile

export type ProfileStatusMessage =
  | 'Basic Profile Complete'
  | 'Personalization Ready'
  | 'Advanced Profile Enabled'

export type ProfileCompleteness = {
  /** Basic profile completion — never reduced by missing advanced fields. */
  percentComplete: number
  basicPercentComplete: number
  advancedPercentComplete: number | null
  completedFields: ProfileFieldKey[]
  missingFields: ProfileFieldKey[]
  basicCompletedFields: ProfileFieldKey[]
  basicMissingFields: ProfileFieldKey[]
  advancedCompletedFields: ProfileFieldKey[]
  advancedMissingFields: ProfileFieldKey[]
  coreFieldsComplete: boolean
  isPersonalizationReady: boolean
  isBasicProfileComplete: boolean
  isAdvancedProfileEnabled: boolean
}

/** Normalized inputs derived from a user profile for archetype consumers. */
export type PersonalizationInputs = {
  age: number | null
  sex: UserSex | null
  heightCm: number | null
  heightIn: number | null
  weightKg: number | null
  weightLbs: number | null
  activityLevel: ActivityLevel | null
  timezone: string | null
  preferredUnits: PreferredUnits
  bodyFatPercent: number | null
  leanMass: number | null
  altitude: number | null
  climate: ProfileClimate | null
  humidity: ProfileHumidity | null
  averageWorkoutDurationMinutes: number | null
}

export type PersonalizationReadiness = 'ready' | 'partial' | 'unavailable'

export type ArchetypePersonalizationSlice = {
  archetypeId: ActivityArchetypeId
  readiness: PersonalizationReadiness
  missingFields: ProfileFieldKey[]
  hints: string[]
  hydrationTarget?: HydrationTargetProfile
}

/** Platform-wide personalization context for dashboards and archetypes. */
export type PersonalizationContext = {
  profile: UserProfile
  inputs: PersonalizationInputs
  completeness: ProfileCompleteness
  statusMessages: ProfileStatusMessage[]
  archetypes: {
    aim_training: ArchetypePersonalizationSlice
    water_intake: ArchetypePersonalizationSlice
    learning: ArchetypePersonalizationSlice
  }
  generatedAt: string
}
