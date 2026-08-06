'use client'

import { useParams } from 'next/navigation'
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'

import { AppBrand, BackNavLink } from '@/components/layout/AppNavigation'
import { FormLoadingMessage } from '@/components/feedback/FormFeedback'
import { HabitProvider } from '@/contexts/HabitContext'
import { PersonalizationProvider } from '@/contexts/PersonalizationContext'
import { HabitMobileNav, HabitNav } from '@/components/layout/HabitNav'
import { supabase } from '@/lib/supabase'

export { PageHeader } from '@/components/layout/PageHeader'

const shellStyle: CSSProperties = {
  minHeight: '100vh',
  display: 'flex',
  flexDirection: 'column',
  background: 'var(--background, #fff)',
  color: 'var(--foreground)',
}

const bodyStyle: CSSProperties = {
  display: 'flex',
  flex: 1,
  minHeight: 0,
}

const sidebarStyle: CSSProperties = {
  width: 220,
  flexShrink: 0,
  padding: '20px 16px',
  borderRight: '1px solid var(--border)',
  background: 'var(--surface-muted)',
}

const mainStyle: CSSProperties = {
  flex: 1,
  minWidth: 0,
  padding: '20px 24px 32px',
  maxWidth: '100%',
}

function HabitShellLayout({ children }: { children?: ReactNode }) {
  return (
    <div style={shellStyle}>
      <header className="habit-shell-header">
        <div className="habit-shell-header__row">
          <AppBrand />
        </div>
        <div className="habit-shell-header__mobile">
          <HabitMobileNav />
        </div>
      </header>
      <div style={bodyStyle}>
        <aside className="habit-sidebar" style={sidebarStyle}>
          <HabitNav />
        </aside>
        <main className="habit-main" style={mainStyle}>
          {children}
        </main>
      </div>
    </div>
  )
}

/**
 * Authenticated habit chrome — Personalization → CTRB → HabitProvider
 * so HabitContext can consume Canonical Temporal Context.
 */
function HabitAuthenticatedShell({
  habitId,
  userId,
  children,
}: {
  habitId: string
  userId: string
  children: ReactNode
}) {
  return (
    <PersonalizationProvider userId={userId}>
      <HabitProvider habitId={habitId}>
        <HabitShellLayout>{children}</HabitShellLayout>
      </HabitProvider>
    </PersonalizationProvider>
  )
}

export function HabitShell({ children }: { children: ReactNode }) {
  const params = useParams<{ habitId: string }>()
  const habitId = params.habitId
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

  if (!habitId) {
    return null
  }

  if (!authReady) {
    return (
      <div style={shellStyle}>
        <header className="habit-shell-header">
          <div className="habit-shell-header__row">
            <AppBrand />
          </div>
        </header>
        <main style={{ ...mainStyle, paddingTop: 24 }}>
          <FormLoadingMessage message="Loading habit…" />
        </main>
      </div>
    )
  }

  if (!userId) {
    return (
      <div style={shellStyle}>
        <header className="habit-shell-header">
          <div className="habit-shell-header__row">
            <AppBrand />
          </div>
        </header>
        <main style={{ ...mainStyle, paddingTop: 24 }}>
          <BackNavLink href="/" label="Dashboard" />
          <p style={{ marginTop: 16, color: 'var(--muted-foreground)' }}>
            Sign in from the dashboard to open this habit.
          </p>
        </main>
      </div>
    )
  }

  return (
    <HabitAuthenticatedShell habitId={habitId} userId={userId}>
      {children}
    </HabitAuthenticatedShell>
  )
}
