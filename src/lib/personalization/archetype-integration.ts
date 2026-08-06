import { buildPersonalizedHydrationTargetFromInputs } from './hydration'
import { buildPersonalizationInputs } from './inputs'
import { computeProfileCompleteness, buildProfileStatusMessages, getProfileFieldLabel } from './profile-completeness'
import type {
  ArchetypePersonalizationSlice,
  PersonalizationContext,
  PersonalizationReadiness,
  ProfileFieldKey,
} from './types'
import type { UserProfile } from '@/lib/user-profile'
import type { ActivityArchetypeId } from '@/lib/archetypes/types'

function resolveReadiness(
  requiredFields: ProfileFieldKey[],
  completeness: ReturnType<typeof computeProfileCompleteness>
): PersonalizationReadiness {
  const missingRequired = requiredFields.filter((field) =>
    completeness.basicMissingFields.includes(field)
  )

  if (missingRequired.length === 0) {
    return 'ready'
  }

  if (completeness.basicPercentComplete >= 40) {
    return 'partial'
  }

  return 'unavailable'
}

function labelMissing(fields: ProfileFieldKey[]): string[] {
  return fields.map((field) => getProfileFieldLabel(field))
}

function buildAimSlice(
  completeness: ReturnType<typeof computeProfileCompleteness>
): ArchetypePersonalizationSlice {
  const required: ProfileFieldKey[] = ['activityLevel', 'age']
  const missingFields = required.filter((field) => completeness.basicMissingFields.includes(field))
  const readiness = resolveReadiness(required, completeness)

  return {
    archetypeId: 'aim_training',
    readiness,
    missingFields,
    hints:
      readiness === 'ready'
        ? ['Profile supports readiness and session planning personalization.']
        : [
            'Add activity level and age to unlock training personalization.',
            ...labelMissing(missingFields).map((label) => `Missing: ${label}`),
          ],
  }
}

function buildWaterSlice(
  profile: UserProfile,
  completeness: ReturnType<typeof computeProfileCompleteness>
): ArchetypePersonalizationSlice {
  const required: ProfileFieldKey[] = ['weight', 'activityLevel']
  const missingFields = required.filter((field) => completeness.basicMissingFields.includes(field))
  const readiness = resolveReadiness(required, completeness)
  const inputs = buildPersonalizationInputs(profile)

  return {
    archetypeId: 'water_intake',
    readiness,
    missingFields,
    hydrationTarget: buildPersonalizedHydrationTargetFromInputs(inputs),
    hints:
      readiness === 'ready'
        ? [
            `Personalized hydration target: ${buildPersonalizedHydrationTargetFromInputs(inputs).recommendedDailyOz} oz/day.`,
          ]
        : [
            'Add weight and activity level for personalized hydration targets.',
            ...labelMissing(missingFields).map((label) => `Missing: ${label}`),
          ],
  }
}

function buildLearningSlice(
  completeness: ReturnType<typeof computeProfileCompleteness>
): ArchetypePersonalizationSlice {
  const required: ProfileFieldKey[] = ['activityLevel', 'timezone']
  const missingFields = required.filter((field) => completeness.basicMissingFields.includes(field))
  const readiness = resolveReadiness(required, completeness)

  return {
    archetypeId: 'learning',
    readiness,
    missingFields,
    hints:
      readiness === 'ready'
        ? ['Profile supports study scheduling and load personalization.']
        : [
            'Add activity level and timezone for study rhythm personalization.',
            ...labelMissing(missingFields).map((label) => `Missing: ${label}`),
          ],
  }
}

export function buildPersonalizationContext(
  profile: UserProfile,
  referenceDate?: string
): PersonalizationContext {
  const completeness = computeProfileCompleteness(profile)
  const inputs = buildPersonalizationInputs(profile)

  return {
    profile,
    inputs,
    completeness,
    statusMessages: buildProfileStatusMessages(completeness),
    archetypes: {
      aim_training: buildAimSlice(completeness),
      water_intake: buildWaterSlice(profile, completeness),
      learning: buildLearningSlice(completeness),
    },
    generatedAt: referenceDate ?? new Date().toISOString(),
  }
}

export function getArchetypePersonalizationSlice(
  context: PersonalizationContext,
  archetypeId: ActivityArchetypeId
): ArchetypePersonalizationSlice | null {
  switch (archetypeId) {
    case 'aim_training':
      return context.archetypes.aim_training
    case 'water_intake':
      return context.archetypes.water_intake
    case 'learning':
      return context.archetypes.learning
    default:
      return null
  }
}

export function getPersonalizationReadinessLabel(readiness: PersonalizationReadiness): string {
  switch (readiness) {
    case 'ready':
      return 'Ready'
    case 'partial':
      return 'Partial'
    case 'unavailable':
      return 'Unavailable'
  }
}
