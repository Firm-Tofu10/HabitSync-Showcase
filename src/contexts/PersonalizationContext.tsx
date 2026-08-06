'use client'

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

import { CanonicalTemporalProvider } from '@/contexts/CanonicalTemporalContext'
import {
  buildPersonalizationContext,
  type PersonalizationContext,
} from '@/lib/personalization'
import { userTimeSettingsFromProfile } from '@/lib/logs'
import { createLocalUserProfileStore, detectBrowserTimezone, type UserProfile } from '@/lib/user-profile'

type PersonalizationContextValue = {
  profile: UserProfile
  context: PersonalizationContext
  updateProfile: (partial: Partial<UserProfile>) => void
}

const PersonalizationReactContext = createContext<PersonalizationContextValue | null>(null)

function bootstrapProfile(store: ReturnType<typeof createLocalUserProfileStore>): UserProfile {
  return store.getProfile()
}

export function PersonalizationProvider({
  userId,
  children,
}: {
  userId?: string
  children: ReactNode
}) {
  const [store] = useState(() => createLocalUserProfileStore(userId))
  const [profile, setProfile] = useState<UserProfile>(() => bootstrapProfile(store))

  const updateProfile = useCallback(
    (partial: Partial<UserProfile>) => {
      const next = store.updateProfile(partial)
      setProfile(next)
    },
    [store]
  )

  const context = useMemo(() => buildPersonalizationContext(profile), [profile])

  const value = useMemo(
    () => ({
      profile,
      context,
      updateProfile,
    }),
    [profile, context, updateProfile]
  )

  const timeSettings = useMemo(
    () =>
      userTimeSettingsFromProfile(profile, {
        fallbackTimezone:
          typeof window !== 'undefined' ? detectBrowserTimezone() : 'UTC',
      }),
    [profile.timezone, profile.previousDayCutoffTime]
  )

  return (
    <PersonalizationReactContext.Provider value={value}>
      {/*
        CTRB foundation (G1A Phase 1): establishes Canonical Temporal Context for
        the subtree. Existing product hooks remain the live temporal path until
        later migration phases consume useCanonicalTemporalContext.
      */}
      <CanonicalTemporalProvider timeSettings={timeSettings}>
        {children}
      </CanonicalTemporalProvider>
    </PersonalizationReactContext.Provider>
  )
}

export function usePersonalization(): PersonalizationContextValue {
  const value = useContext(PersonalizationReactContext)
  if (!value) {
    throw new Error('usePersonalization must be used within PersonalizationProvider')
  }
  return value
}

export function usePersonalizationOptional(): PersonalizationContextValue | null {
  return useContext(PersonalizationReactContext)
}
