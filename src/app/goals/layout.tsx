'use client'

import { useEffect, useState, type ReactNode } from 'react'

import { FormLoadingMessage } from '@/components/feedback/FormFeedback'
import { AppPageShell } from '@/components/layout/AppNavigation'
import { PersonalizationProvider } from '@/contexts/PersonalizationContext'
import { supabase } from '@/lib/supabase'

/**
 * Goals route composition — matches Home authenticated hierarchy:
 *
 *   PersonalizationProvider
 *     └─ CanonicalTemporalProvider (CTRB, nested by PersonalizationProvider)
 *
 * Blocks children until auth is resolved so CTC consumers never mount outside CTRB.
 * Signed-out trees render children without Personalization (sign-in empty states).
 */
export default function GoalsLayout({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null>(null)
  const [authReady, setAuthReady] = useState(false)

  useEffect(() => {
    let cancelled = false

    void supabase.auth.getUser().then(({ data: { user } }) => {
      if (cancelled) {
        return
      }
      setUserId(user?.id ?? null)
      setAuthReady(true)
    })

    return () => {
      cancelled = true
    }
  }, [])

  if (!authReady) {
    return (
      <AppPageShell variant="goals">
        <FormLoadingMessage message="Loading goals…" />
      </AppPageShell>
    )
  }

  if (!userId) {
    return children
  }

  return <PersonalizationProvider userId={userId}>{children}</PersonalizationProvider>
}
