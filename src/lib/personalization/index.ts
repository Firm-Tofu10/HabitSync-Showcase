export type {
  ArchetypePersonalizationSlice,
  PersonalizationContext,
  PersonalizationInputs,
  PersonalizationReadiness,
  ProfileCompleteness,
  ProfileFieldKey,
  ProfileStatusMessage,
} from './types'

export {
  computeProfileCompleteness,
  buildProfileStatusMessages,
  getProfileFieldLabel,
} from './profile-completeness'
export { buildPersonalizationInputs } from './inputs'

export {
  buildPersonalizedHydrationTarget,
  buildPersonalizedHydrationTargetFromInputs,
  mapPersonalizationToHydrationInput,
} from './hydration'

export {
  buildPersonalizationContext,
  getArchetypePersonalizationSlice,
  getPersonalizationReadinessLabel,
} from './archetype-integration'

export type {
  AdvancedProfileConsumerIntegration,
  AdvancedProfileFieldConsumption,
  FutureAdvancedProfileIntegrations,
} from './future-advanced-profile-extensions'
export {
  FUTURE_ADVANCED_PROFILE_CONSUMPTION,
} from './future-advanced-profile-extensions'

export type {
  FutureArchetypePersonalizationMapping,
  FuturePersonalizationIntegrations,
  NutritionPersonalizationIntegration,
  NutritionPersonalizationTargets,
  RunningPersonalizationIntegration,
  RunningPersonalizationTargets,
  SleepPersonalizationIntegration,
  SleepPersonalizationTargets,
  WeightliftingPersonalizationIntegration,
  WeightliftingPersonalizationTargets,
} from './future-extensions'
export { FUTURE_PERSONALIZATION_MAPPINGS } from './future-extensions'
