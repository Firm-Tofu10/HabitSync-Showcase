import { DEFAULT_DAILY_GOAL_OZ } from './constants'

export type ActivityLevel = 'low' | 'moderate' | 'high'

export type ClimateProfile = 'temperate' | 'hot'

export type HydrationProfileInput = {
  weightLbs?: number
  activityLevel?: ActivityLevel
  climate?: ClimateProfile
  exerciseMinutes?: number
}

export type HydrationTargetProfile = {
  recommendedDailyOz: number
  baselineOz: number
  activityBonusOz: number
  climateBonusOz: number
  exerciseBonusOz: number
  profileApplied: boolean
  notes: string[]
}

const BASE_OZ_PER_LB = 0.5
const ACTIVITY_BONUS: Record<ActivityLevel, number> = {
  low: 0,
  moderate: 8,
  high: 16,
}
const CLIMATE_BONUS: Record<ClimateProfile, number> = {
  temperate: 0,
  hot: 12,
}
const EXERCISE_BONUS_PER_30_MIN = 8

/**
 * Future-compatible hydration target calculator.
 * Uses safe defaults when profile fields are absent.
 */
export function computeHydrationTarget(input: HydrationProfileInput = {}): number {
  return buildHydrationTargetProfile(input).recommendedDailyOz
}

export function buildHydrationTargetProfile(
  input: HydrationProfileInput = {}
): HydrationTargetProfile {
  const hasProfileInput =
    (input.weightLbs !== undefined && input.weightLbs > 0) ||
    input.activityLevel !== undefined ||
    input.climate !== undefined ||
    (input.exerciseMinutes !== undefined && input.exerciseMinutes > 0)

  if (!hasProfileInput) {
    return {
      recommendedDailyOz: DEFAULT_DAILY_GOAL_OZ,
      baselineOz: DEFAULT_DAILY_GOAL_OZ,
      activityBonusOz: 0,
      climateBonusOz: 0,
      exerciseBonusOz: 0,
      profileApplied: false,
      notes: [`Default baseline: ${DEFAULT_DAILY_GOAL_OZ} oz (profile integration pending)`],
    }
  }

  const notes: string[] = []
  let baselineOz = DEFAULT_DAILY_GOAL_OZ
  if (input.weightLbs !== undefined && input.weightLbs > 0) {
    baselineOz = Math.round(input.weightLbs * BASE_OZ_PER_LB)
    notes.push(`Weight-based baseline: ${baselineOz} oz`)
  } else {
    notes.push(`Default baseline: ${DEFAULT_DAILY_GOAL_OZ} oz (weight not provided)`)
  }

  const activityBonusOz = input.activityLevel ? ACTIVITY_BONUS[input.activityLevel] : 0
  if (input.activityLevel) {
    notes.push(`Activity level (${input.activityLevel}): +${activityBonusOz} oz`)
  }

  const climateBonusOz = input.climate ? CLIMATE_BONUS[input.climate] : 0
  if (input.climate) {
    notes.push(`Climate (${input.climate}): +${climateBonusOz} oz`)
  }

  const exerciseMinutes = input.exerciseMinutes ?? 0
  const exerciseBonusOz =
    exerciseMinutes > 0
      ? Math.floor(exerciseMinutes / 30) * EXERCISE_BONUS_PER_30_MIN
      : 0
  if (exerciseMinutes > 0) {
    notes.push(`Exercise volume (${exerciseMinutes} min): +${exerciseBonusOz} oz`)
  }

  const recommendedDailyOz = Math.max(
    48,
    baselineOz + activityBonusOz + climateBonusOz + exerciseBonusOz
  )

  return {
    recommendedDailyOz,
    baselineOz,
    activityBonusOz,
    climateBonusOz,
    exerciseBonusOz,
    profileApplied: true,
    notes,
  }
}
