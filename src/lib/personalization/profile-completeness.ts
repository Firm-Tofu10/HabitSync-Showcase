import {
  ADVANCED_PROFILE_FIELDS,
  BASIC_PROFILE_FIELDS,
  PERSONALIZATION_CORE_FIELDS,
  USER_PROFILE_FIELD_LABELS,
  type UserProfile,
} from '@/lib/user-profile'

import type { ProfileCompleteness, ProfileFieldKey, ProfileStatusMessage } from './types'

function isBasicFieldComplete(field: (typeof BASIC_PROFILE_FIELDS)[number], profile: UserProfile): boolean {
  switch (field) {
    case 'preferredUnits':
      return profile.preferredUnits === 'metric' || profile.preferredUnits === 'imperial'
    case 'age':
      return profile.age !== undefined && profile.age > 0
    case 'height':
    case 'weight':
      return profile[field] !== undefined && profile[field]! > 0
    case 'sex':
    case 'activityLevel':
    case 'timezone':
      return profile[field] !== undefined && profile[field] !== ''
    default:
      return false
  }
}

function isAdvancedFieldComplete(
  field: (typeof ADVANCED_PROFILE_FIELDS)[number],
  profile: UserProfile
): boolean {
  switch (field) {
    case 'bodyFatPercent':
      return profile.bodyFatPercent !== undefined && profile.bodyFatPercent > 0 && profile.bodyFatPercent <= 100
    case 'leanMass':
      return profile.leanMass !== undefined && profile.leanMass > 0
    case 'altitude':
      return profile.altitude !== undefined && profile.altitude >= 0
    case 'climate':
    case 'humidity':
      return profile[field] !== undefined
    case 'averageWorkoutDurationMinutes':
      return (
        profile.averageWorkoutDurationMinutes !== undefined &&
        profile.averageWorkoutDurationMinutes > 0
      )
    default:
      return false
  }
}

function computePercent(completed: number, total: number): number {
  if (total === 0) {
    return 100
  }
  return Math.round((completed / total) * 100)
}

export function buildProfileStatusMessages(
  completeness: ProfileCompleteness
): ProfileStatusMessage[] {
  const messages: ProfileStatusMessage[] = []

  if (completeness.isBasicProfileComplete) {
    messages.push('Basic Profile Complete')
  }

  if (completeness.isPersonalizationReady) {
    messages.push('Personalization Ready')
  }

  if (completeness.isAdvancedProfileEnabled) {
    messages.push('Advanced Profile Enabled')
  }

  return messages
}

export function computeProfileCompleteness(profile: UserProfile): ProfileCompleteness {
  const basicCompletedFields = BASIC_PROFILE_FIELDS.filter((field) =>
    isBasicFieldComplete(field, profile)
  )
  const basicMissingFields = BASIC_PROFILE_FIELDS.filter(
    (field) => !isBasicFieldComplete(field, profile)
  )
  const basicPercentComplete = computePercent(
    basicCompletedFields.length,
    BASIC_PROFILE_FIELDS.length
  )

  const advancedProfileEnabled = profile.advancedProfileEnabled === true
  const advancedCompletedFields = ADVANCED_PROFILE_FIELDS.filter((field) =>
    isAdvancedFieldComplete(field, profile)
  )
  const advancedMissingFields = ADVANCED_PROFILE_FIELDS.filter(
    (field) => !isAdvancedFieldComplete(field, profile)
  )
  const advancedPercentComplete = advancedProfileEnabled
    ? computePercent(advancedCompletedFields.length, ADVANCED_PROFILE_FIELDS.length)
    : null

  const coreFieldsComplete = PERSONALIZATION_CORE_FIELDS.every((field) =>
    isBasicFieldComplete(field, profile)
  )

  const completedFields: ProfileFieldKey[] = advancedProfileEnabled
    ? [...basicCompletedFields, ...advancedCompletedFields]
    : [...basicCompletedFields]

  const missingFields: ProfileFieldKey[] = advancedProfileEnabled
    ? [...basicMissingFields, ...advancedMissingFields]
    : [...basicMissingFields]

  return {
    percentComplete: basicPercentComplete,
    basicPercentComplete,
    advancedPercentComplete,
    completedFields,
    missingFields,
    basicCompletedFields: [...basicCompletedFields],
    basicMissingFields: [...basicMissingFields],
    advancedCompletedFields: advancedProfileEnabled ? [...advancedCompletedFields] : [],
    advancedMissingFields: advancedProfileEnabled ? [...advancedMissingFields] : [],
    coreFieldsComplete,
    isPersonalizationReady: coreFieldsComplete,
    isBasicProfileComplete: basicMissingFields.length === 0,
    isAdvancedProfileEnabled: advancedProfileEnabled,
  }
}

export function getProfileFieldLabel(field: ProfileFieldKey): string {
  if (field in USER_PROFILE_FIELD_LABELS) {
    return USER_PROFILE_FIELD_LABELS[field as keyof typeof USER_PROFILE_FIELD_LABELS]
  }
  return field
}
