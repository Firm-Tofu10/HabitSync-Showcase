/**
 * @vitest-environment jsdom
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { getCalendarTodayDateKey, getDefaultPerformedDate } from '@/lib/logs'
import { userTimeSettingsFromProfile } from '@/lib/logs/user-time-settings'
import {
  createLocalUserProfileStore,
  saveStoredUserProfile,
  type UserProfile,
} from '@/lib/user-profile'

const USER_ID = 'user-authenticated-1'
const DENVER_PROFILE: Partial<UserProfile> = {
  timezone: 'America/Denver',
  previousDayCutoffTime: '04:00',
}

/** 2026-07-10 00:01 America/Denver */
const REPRO_NOW = new Date('2026-07-10T06:01:00.000Z')

describe('habit route authenticated profile loading', () => {
  beforeEach(() => {
    window.localStorage.clear()
    saveStoredUserProfile(
      {
        preferredUnits: 'metric',
        advancedProfileEnabled: false,
        ...DENVER_PROFILE,
      },
      USER_ID
    )
  })

  afterEach(() => {
    window.localStorage.clear()
  })

  it('loads keyed profile for authenticated user, not anonymous default', () => {
    const anonymous = createLocalUserProfileStore(undefined).getProfile()
    const authenticated = createLocalUserProfileStore(USER_ID).getProfile()

    expect(anonymous.previousDayCutoffTime).toBe('00:00')
    expect(authenticated.previousDayCutoffTime).toBe('04:00')
    expect(authenticated.timezone).toBe('America/Denver')
  })

  it('dashboard and habit route read the same keyed profile', () => {
    const dashboardStore = createLocalUserProfileStore(USER_ID)
    const habitRouteStore = createLocalUserProfileStore(USER_ID)

    expect(dashboardStore.getProfile()).toEqual(habitRouteStore.getProfile())
    expect(dashboardStore.getProfile().previousDayCutoffTime).toBe('04:00')
  })

  it('defaults performed date to previous day at 00:01 Denver with 04:00 cutoff', () => {
    const settings = userTimeSettingsFromProfile(
      createLocalUserProfileStore(USER_ID).getProfile()
    )

    expect(getCalendarTodayDateKey(settings, REPRO_NOW)).toBe('2026-07-10')
    expect(getDefaultPerformedDate(settings, REPRO_NOW)).toBe('2026-07-09')
  })

  it('anonymous profile still defaults to calendar day before cutoff (regression guard)', () => {
    const settings = userTimeSettingsFromProfile(
      createLocalUserProfileStore(undefined).getProfile(),
      { fallbackTimezone: 'America/Denver' }
    )

    expect(getDefaultPerformedDate(settings, REPRO_NOW)).toBe('2026-07-10')
  })
})

describe('HabitShell personalization gate', () => {
  it('places Personalization → HabitProvider so HabitContext can consume CTC', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'src/components/layout/HabitShell.tsx'),
      'utf8'
    )

    expect(source).toContain('<PersonalizationProvider userId={userId}>')
    expect(source).toContain('<HabitProvider habitId={habitId}>')
    expect(source).not.toMatch(/PersonalizationProvider userId=\{user\?\.id\}/)
    // HabitProvider must nest inside Personalization (CTRB), not the reverse.
    expect(source.indexOf('<PersonalizationProvider')).toBeLessThan(
      source.indexOf('<HabitProvider habitId={habitId}>')
    )
  })
})
