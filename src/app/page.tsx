'use client'

import { useEffect, useState } from 'react'

import {
  FormErrorMessage,
  FormSuccessMessage,
  formPrimaryButtonStyle,
} from '@/components/feedback/FormFeedback'
import { AppPageShell } from '@/components/layout/AppNavigation'
import { AppTopNav } from '@/components/layout/AppTopNav'
import { PageHeader } from '@/components/layout/PageHeader'
import { ProfileSummaryCard } from '@/components/profile/ProfileSummaryCard'
import { GlobalDashboardView } from '@/components/dashboard/GlobalDashboardView'
import { PersonalizationProvider } from '@/contexts/PersonalizationContext'
import { useCapacityEvents } from '@/hooks/useCapacityEvents'
import { useCanonicalTemporalContext } from '@/contexts/CanonicalTemporalContext'
import type { Database } from '@/lib/database.types'
import { supabase } from '@/lib/supabase'

type HabitRow = Database['public']['Tables']['habits']['Row']

/**
 * Authenticated Home content — must render inside PersonalizationProvider → CTRB.
 * Capacity, Vacation, and Dashboard all consume the same Canonical Temporal Context.
 *
 * Time / Vacation / Create Habit workflows are reached from Today's Context
 * (compact actions under Focus). Profile remains a page-level panel.
 */
function HomeAuthenticatedContent({
  user,
  habits,
  setHabits,
}: {
  user: { id: string; email?: string }
  habits: HabitRow[]
  setHabits: (habits: HabitRow[]) => void
}) {
  const temporal = useCanonicalTemporalContext()
  const { events: capacityEvents, reload: reloadCapacityEvents } = useCapacityEvents(
    user.id,
    temporal.capacityReferenceDate
  )

  return (
    <AppPageShell variant="dashboard">
      <AppTopNav />
      <GlobalDashboardView
        habits={habits}
        userEmail={user.email}
        userId={user.id}
        capacityEvents={capacityEvents}
        onHabitsChange={setHabits}
        onCapacityChanged={() => void reloadCapacityEvents()}
      />
      <ProfileSummaryCard />
    </AppPageShell>
  )
}

export default function Home() {
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null)
  const [habits, setHabits] = useState<HabitRow[]>([])
  const [loginLoading, setLoginLoading] = useState(false)
  const [loginMessage, setLoginMessage] = useState<string | null>(null)
  const [loginError, setLoginError] = useState<string | null>(null)

  useEffect(() => {
    const init = async () => {
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser()

      if (!authUser) {
        setUser(null)
        return
      }

      setUser({ id: authUser.id, email: authUser.email })

      const { data } = await supabase
        .from('habits')
        .select('*')
        .eq('user_id', authUser.id)

      setHabits(data ?? [])
    }

    init()
  }, [])

  const login = async () => {
    setLoginLoading(true)
    setLoginMessage(null)
    setLoginError(null)

    const { error } = await supabase.auth.signInWithOtp({
      email: 'brysonnbenson10@gmail.com',
    })

    if (error) {
      setLoginError(error.message)
    } else {
      setLoginMessage('Check your email for a login link.')
    }

    setLoginLoading(false)
  }

  if (!user) {
    return (
      <AppPageShell variant="dashboard">
        <PageHeader
          title="HabitSync"
          description="Sign in to see your dashboard, log habits, and track progress."
        />
        <button
          type="button"
          onClick={login}
          disabled={loginLoading}
          style={formPrimaryButtonStyle(loginLoading)}
        >
          {loginLoading ? 'Sending link…' : 'Send login link'}
        </button>
        <FormSuccessMessage message={loginMessage} />
        <FormErrorMessage message={loginError} />
      </AppPageShell>
    )
  }

  return (
    <PersonalizationProvider userId={user.id}>
      <HomeAuthenticatedContent user={user} habits={habits} setHabits={setHabits} />
    </PersonalizationProvider>
  )
}
