'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import {
  DeveloperModuleHeader,
  DeveloperPanel,
} from '@/components/developer-workspace/DeveloperWorkspaceShell'
import {
  EngineInspectorSummary,
  HabitInspectorSummary,
  LoggingInspectorSummary,
} from '@/components/developer-workspace/InspectorSummaries'
import { useCanonicalTemporalContext } from '@/contexts/CanonicalTemporalContext'
import { PersonalizationProvider } from '@/contexts/PersonalizationContext'
import { useCapacityEvents } from '@/hooks/useCapacityEvents'
import { fetchLogsForDisplay } from '@/lib/analytics/fetch-sessions'
import type { LogDisplayRecord } from '@/lib/analytics/types'
import { buildCanonicalEnrichedPlatformSummaries } from '@/lib/archetypes/build-canonical-enriched-platform-summaries'
import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import type { Database } from '@/lib/database.types'
import { createSupabaseGoalRepository } from '@/lib/goals'
import { loadGoalsOrganizationState } from '@/lib/goals/organization'
import { createSupabaseHabitRelationshipRepository } from '@/lib/habits/supabase-habit-relationship-repository'
import { supabase } from '@/lib/supabase'

type HabitRow = Database['public']['Tables']['habits']['Row']

type InspectorMode = 'engines' | 'habit' | 'logging'

function selectStyle() {
  return {
    width: '100%',
    maxWidth: 420,
    padding: '8px 10px',
    borderRadius: 8,
    border: '1px solid var(--border)',
    background: 'var(--background)',
    color: 'var(--foreground)',
    fontSize: 14,
  } as const
}

function InspectorInner({
  mode,
  userId,
  habits,
}: {
  mode: InspectorMode
  userId: string
  habits: HabitRow[]
}) {
  const temporal = useCanonicalTemporalContext()
  const referenceDate = temporal.presentationReferenceDate
  const capacityReferenceDate = temporal.capacityReferenceDate
  const [selectedHabitId, setSelectedHabitId] = useState(habits[0]?.id ?? '')
  const [summaries, setSummaries] = useState<HabitPlatformSummary[]>([])
  const [logs, setLogs] = useState<LogDisplayRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const { buildContext } = useCapacityEvents(userId, capacityReferenceDate)

  const reloadSummaries = useCallback(async () => {
    if (habits.length === 0) {
      setSummaries([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const repository = createSupabaseGoalRepository(supabase)
      const relationshipRepository = createSupabaseHabitRelationshipRepository(supabase)
      const [organization, relationships] = await Promise.all([
        loadGoalsOrganizationState(repository, supabase, userId),
        relationshipRepository.listForUser(userId),
      ])
      const capacity = buildContext(organization.habitGoalMap)
      const result = await buildCanonicalEnrichedPlatformSummaries({
        supabase,
        habits,
        referenceDate,
        capacity,
        relationships,
      })
      setSummaries(result.summaries)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Platform Summaries')
    } finally {
      setLoading(false)
    }
  }, [habits, userId, referenceDate, buildContext])

  useEffect(() => {
    void reloadSummaries()
  }, [reloadSummaries])

  useEffect(() => {
    if (!selectedHabitId || mode !== 'logging') {
      setLogs([])
      return
    }
    let cancelled = false
    ;(async () => {
      const rows = await fetchLogsForDisplay(supabase, selectedHabitId)
      if (!cancelled) setLogs(rows)
    })()
    return () => {
      cancelled = true
    }
  }, [selectedHabitId, mode])

  const selectedSummary = useMemo(
    () => summaries.find((summary) => summary.habitId === selectedHabitId) ?? null,
    [summaries, selectedHabitId]
  )
  const selectedHabit = useMemo(
    () => habits.find((habit) => habit.id === selectedHabitId) ?? null,
    [habits, selectedHabitId]
  )

  const titles: Record<InspectorMode, { title: string; description: string }> = {
    engines: {
      title: 'Engine Inspector',
      description:
        'Consumes Platform Summary engine contracts. Does not recalculate Health, Consistency, Performance, Coaching, or Readiness.',
    },
    habit: {
      title: 'Habit Inspector',
      description:
        'Inspect configuration, archetype, expectations, shared presentation, and engine outputs for one habit.',
    },
    logging: {
      title: 'Logging Inspector',
      description:
        'Inspect raw logs for a habit alongside Platform Summary opportunity / streak presentation.',
    },
  }

  return (
    <>
      <DeveloperModuleHeader {...titles[mode]} />

      <DeveloperPanel title="Selection" style={{ marginBottom: 16 }}>
        <div style={{ display: 'grid', gap: 10 }}>
          <label style={{ fontSize: 13 }}>
            Habit
            <select
              style={{ ...selectStyle(), display: 'block', marginTop: 6 }}
              value={selectedHabitId}
              onChange={(event) => setSelectedHabitId(event.target.value)}
              disabled={habits.length === 0}
            >
              {habits.length === 0 ? <option value="">No habits</option> : null}
              {habits.map((habit) => (
                <option key={habit.id} value={habit.id}>
                  {habit.name}
                </option>
              ))}
            </select>
          </label>
          <div style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>
            Reference date: <code>{referenceDate}</code> · Capacity date:{' '}
            <code>{capacityReferenceDate}</code>
          </div>
          {error ? <p style={{ margin: 0, color: '#dc2626', fontSize: 13 }}>{error}</p> : null}
          {loading ? (
            <p style={{ margin: 0, color: 'var(--muted-foreground)', fontSize: 13 }}>Loading…</p>
          ) : null}
        </div>
      </DeveloperPanel>

      {mode === 'engines' && selectedSummary ? (
        <EngineInspectorSummary summary={selectedSummary} />
      ) : null}

      {mode === 'habit' && selectedHabit && selectedSummary ? (
        <HabitInspectorSummary habit={selectedHabit} summary={selectedSummary} />
      ) : null}

      {mode === 'logging' && selectedHabit ? (
        <LoggingInspectorSummary summary={selectedSummary} logs={logs} />
      ) : null}

      {!loading && !error && !selectedSummary && selectedHabitId ? (
        <DeveloperPanel>
          <p style={{ margin: 0, color: 'var(--muted-foreground)', fontSize: 13 }}>
            Platform Summary not available for this habit in the current pipeline result.
          </p>
        </DeveloperPanel>
      ) : null}
    </>
  )
}

function InspectorBootstrap({ mode }: { mode: InspectorMode }) {
  const [userId, setUserId] = useState<string | null>(null)
  const [habits, setHabits] = useState<HabitRow[]>([])
  const [bootError, setBootError] = useState<string | null>(null)
  const [booting, setBooting] = useState(true)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (cancelled) return
      if (!user) {
        setBootError('Sign in on the product Dashboard first, then reopen this inspector.')
        setBooting(false)
        return
      }
      setUserId(user.id)
      const { data, error } = await supabase
        .from('habits')
        .select('*')
        .eq('user_id', user.id)
        .order('name')
      if (cancelled) return
      if (error) {
        setBootError(error.message)
        setBooting(false)
        return
      }
      setHabits(data ?? [])
      setBooting(false)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  if (booting) {
    return (
      <DeveloperPanel>
        <p style={{ margin: 0, color: 'var(--muted-foreground)' }}>Loading session…</p>
      </DeveloperPanel>
    )
  }

  if (bootError || !userId) {
    return (
      <>
        <DeveloperModuleHeader
          title={mode === 'engines' ? 'Engine Inspector' : mode === 'habit' ? 'Habit Inspector' : 'Logging Inspector'}
          description="Requires an authenticated HabitSync session."
        />
        <DeveloperPanel>
          <p style={{ margin: 0, color: '#dc2626' }}>{bootError ?? 'Not signed in.'}</p>
        </DeveloperPanel>
      </>
    )
  }

  return (
    <PersonalizationProvider userId={userId}>
      <InspectorInner mode={mode} userId={userId} habits={habits} />
    </PersonalizationProvider>
  )
}

export function DeveloperInspectorPage({ mode }: { mode: InspectorMode }) {
  return <InspectorBootstrap mode={mode} />
}
