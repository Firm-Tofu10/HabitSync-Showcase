'use client'

import {
  createContext,
  useContext,
  useMemo,
  type ReactNode,
} from 'react'

import type { UserTimeSettings } from '@/lib/logs'
import {
  assertCanonicalTemporalAliases,
  resolveCanonicalTemporalContext,
  type CanonicalTemporalContext,
} from '@/lib/time/canonical-temporal-context'

export type { CanonicalTemporalContext }

const CanonicalTemporalReactContext = createContext<CanonicalTemporalContext | null>(
  null
)

export type CanonicalTemporalProviderProps = {
  children: ReactNode
  /** Resolved Time Settings for this authenticated tree (from Personalization). */
  timeSettings: UserTimeSettings
  /**
   * Optional fixed clock for tests. Production omits this — resolution uses `new Date()`.
   * Does not change Time System formulas.
   */
  now?: Date
}

/**
 * Canonical Temporal Resolution Boundary (CTRB).
 *
 * Mount inside {@link PersonalizationProvider} with Time Settings from the profile.
 * Establishes {@link CanonicalTemporalContext} for the subtree.
 *
 * Phase 1: foundation only — existing product hooks remain the live temporal path
 * until later migration phases consume {@link useCanonicalTemporalContext}.
 */
export function CanonicalTemporalProvider({
  children,
  timeSettings,
  now,
}: CanonicalTemporalProviderProps) {
  const value = useMemo(() => {
    const context = resolveCanonicalTemporalContext({
      timeSettings,
      now,
    })
    assertCanonicalTemporalAliases(context)
    return context
  }, [
    timeSettings.timezone,
    timeSettings.previousDayCutoffTime,
    now,
  ])

  return (
    <CanonicalTemporalReactContext.Provider value={value}>
      {children}
    </CanonicalTemporalReactContext.Provider>
  )
}

/**
 * Public consumer API for Canonical Temporal Context.
 * Fails loudly when called outside {@link CanonicalTemporalProvider}.
 */
export function useCanonicalTemporalContext(): CanonicalTemporalContext {
  const value = useContext(CanonicalTemporalReactContext)
  if (!value) {
    throw new Error(
      'useCanonicalTemporalContext must be used within CanonicalTemporalProvider'
    )
  }
  return value
}

/** Optional read for migration / tests — prefer {@link useCanonicalTemporalContext} in product UI. */
export function useCanonicalTemporalContextOptional(): CanonicalTemporalContext | null {
  return useContext(CanonicalTemporalReactContext)
}
