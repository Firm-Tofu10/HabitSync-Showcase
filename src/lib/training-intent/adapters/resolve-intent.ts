import { getTrainingIntentProfile } from '../intent-profiles'
import type { ActivityArchetypeId } from '@/lib/archetypes/types'
import type { TrainingIntent } from '../types'

export function resolveArchetypeIntent(input: {
  archetypeId: ActivityArchetypeId
  selectedIntent?: TrainingIntent
  userDeclared?: boolean
}): { selectedIntent: TrainingIntent; userDeclared: boolean } {
  const profile = getTrainingIntentProfile(input.archetypeId)

  if (
    input.selectedIntent &&
    profile.supportedIntents.includes(input.selectedIntent)
  ) {
    return {
      selectedIntent: input.selectedIntent,
      userDeclared: input.userDeclared ?? true,
    }
  }

  return {
    selectedIntent: profile.defaultIntent,
    userDeclared: false,
  }
}
