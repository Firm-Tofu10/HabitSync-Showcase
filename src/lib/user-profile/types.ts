/** User profile foundation — authentication remains separate. */

export type PreferredUnits = 'metric' | 'imperial'

export type UserSex = 'male' | 'female' | 'other' | 'prefer_not_to_say'

export type ActivityLevel = 'low' | 'moderate' | 'high'

export type ProfileClimate = 'temperate' | 'hot' | 'cold' | 'humid'

export type ProfileHumidity = 'low' | 'moderate' | 'high'

export type UserProfile = {
  age?: number
  sex?: UserSex
  /** Centimeters when metric; total inches when imperial. */
  height?: number
  /** Kilograms when metric; pounds when imperial. */
  weight?: number
  preferredUnits: PreferredUnits
  activityLevel?: ActivityLevel
  /** IANA timezone identifier, e.g. America/New_York */
  timezone?: string
  /**
   * Local HH:mm before which new logs default to the previous calendar day.
   * Example: "02:00" means activities logged before 2:00 AM default to yesterday.
   */
  previousDayCutoffTime?: string
  /** When true, advanced fields are shown and tracked separately. */
  advancedProfileEnabled?: boolean
  bodyFatPercent?: number
  /** Same unit system as weight (kg or lbs). */
  leanMass?: number
  /** Meters when metric; feet when imperial. */
  altitude?: number
  climate?: ProfileClimate
  humidity?: ProfileHumidity
  averageWorkoutDurationMinutes?: number
}

export const DEFAULT_USER_PROFILE: UserProfile = {
  preferredUnits: 'metric',
  advancedProfileEnabled: false,
  previousDayCutoffTime: '00:00',
}

export const BASIC_PROFILE_FIELDS = [
  'weight',
  'height',
  'age',
  'sex',
  'activityLevel',
  'preferredUnits',
  'timezone',
] as const satisfies ReadonlyArray<keyof UserProfile>

export const ADVANCED_PROFILE_FIELDS = [
  'bodyFatPercent',
  'leanMass',
  'altitude',
  'climate',
  'humidity',
  'averageWorkoutDurationMinutes',
] as const satisfies ReadonlyArray<keyof UserProfile>

export const USER_PROFILE_FIELD_LABELS: Record<
  (typeof BASIC_PROFILE_FIELDS)[number] | (typeof ADVANCED_PROFILE_FIELDS)[number],
  string
> = {
  age: 'Age',
  sex: 'Sex',
  height: 'Height',
  weight: 'Weight',
  preferredUnits: 'Preferred units',
  activityLevel: 'Activity level',
  timezone: 'Timezone',
  bodyFatPercent: 'Body fat %',
  leanMass: 'Lean mass',
  altitude: 'Altitude',
  climate: 'Climate',
  humidity: 'Humidity',
  averageWorkoutDurationMinutes: 'Average workout duration',
}

/** Fields that unlock core personalization across archetypes. */
export const PERSONALIZATION_CORE_FIELDS = [
  'weight',
  'activityLevel',
  'preferredUnits',
] as const satisfies ReadonlyArray<keyof UserProfile>

export type UserProfileStore = {
  getProfile(): UserProfile
  updateProfile(partial: Partial<UserProfile>): UserProfile
}

function normalizeLoadedProfile(parsed: Partial<UserProfile>): UserProfile {
  return {
    ...DEFAULT_USER_PROFILE,
    ...parsed,
    preferredUnits: parsed.preferredUnits ?? 'metric',
    advancedProfileEnabled: parsed.advancedProfileEnabled ?? false,
    previousDayCutoffTime: parsed.previousDayCutoffTime ?? '00:00',
  }
}

/** In-memory profile store for tests and server-side use. */
export function createInMemoryUserProfileStore(
  initial: UserProfile = DEFAULT_USER_PROFILE
): UserProfileStore {
  let profile: UserProfile = normalizeLoadedProfile(initial)

  return {
    getProfile() {
      return { ...profile }
    },
    updateProfile(partial) {
      profile = normalizeLoadedProfile({ ...profile, ...partial })
      return { ...profile }
    },
  }
}

const STORAGE_PREFIX = 'habitsync-user-profile'

function storageKey(userId?: string): string {
  return userId ? `${STORAGE_PREFIX}:${userId}` : STORAGE_PREFIX
}

/** Client-side profile persistence — not tied to authentication. */
export function loadStoredUserProfile(userId?: string): UserProfile {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_USER_PROFILE }
  }

  try {
    const raw = window.localStorage.getItem(storageKey(userId))
    if (!raw) {
      return { ...DEFAULT_USER_PROFILE }
    }
    const parsed = JSON.parse(raw) as Partial<UserProfile>
    return normalizeLoadedProfile(parsed)
  } catch {
    return { ...DEFAULT_USER_PROFILE }
  }
}

export function saveStoredUserProfile(profile: UserProfile, userId?: string): void {
  if (typeof window === 'undefined') {
    return
  }

  window.localStorage.setItem(storageKey(userId), JSON.stringify(profile))
}

export function createLocalUserProfileStore(userId?: string): UserProfileStore {
  let profile = loadStoredUserProfile(userId)

  return {
    getProfile() {
      return { ...profile }
    },
    updateProfile(partial) {
      profile = normalizeLoadedProfile({ ...profile, ...partial })
      saveStoredUserProfile(profile, userId)
      return { ...profile }
    },
  }
}
