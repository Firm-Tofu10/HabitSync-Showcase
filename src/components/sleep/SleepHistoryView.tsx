'use client'

import { useCallback, useEffect, useState } from 'react'

import { ContentPanel } from '@/components/layout/ContentPanel'
import { PageHeader } from '@/components/layout/HabitShell'
import { useHabitContext } from '@/contexts/HabitContext'
import { habitSectionPath } from '@/lib/navigation/habit-routes'
import { ARCHETYPE_PRESENTATION } from '@/lib/presentation/archetype-presentation'
import { PresentationGuidedEmptyState } from '@/lib/presentation/presentation-states'
import { fetchSleepEntries, type SleepEntry } from '@/lib/sleep'
import { supabase } from '@/lib/supabase'

export function SleepHistoryView() {
  const { habit, habitId } = useHabitContext()
  const [entries, setEntries] = useState<SleepEntry[]>([])
  const [loading, setLoading] = useState(true)
  const copy = ARCHETYPE_PRESENTATION.sleep

  const reloadEntries = useCallback(async () => {
    if (!habit) {
      return
    }

    setLoading(true)
    try {
      const data = await fetchSleepEntries(supabase, habit.id)
      setEntries(data)
    } catch (error) {
      console.error('fetchSleepEntries failed', error)
      setEntries([])
    } finally {
      setLoading(false)
    }
  }, [habit])

  useEffect(() => {
    void reloadEntries()
  }, [reloadEntries])

  return (
    <div>
      <PageHeader
        title="Log history"
        description="Chronological sleep duration logs."
      />

      <ContentPanel title="Recent nights">
        {loading ? (
          <p style={{ margin: 0, color: 'var(--muted-foreground)', fontSize: 14 }}>Loading…</p>
        ) : entries.length === 0 ? (
          <PresentationGuidedEmptyState
            title={copy.historyEmpty}
            message={copy.historyEmptyHint}
            actionLabel="Go to Overview"
            actionHref={habitSectionPath(habitId, 'overview')}
          />
        ) : (
          <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 8, fontSize: 14 }}>
            {entries.map((entry) => (
              <li key={entry.logId}>
                <strong>{entry.date}</strong> — {entry.durationHours} hours
                {entry.confidence === 'estimated' ? ' (estimated)' : ''}
              </li>
            ))}
          </ul>
        )}
      </ContentPanel>
    </div>
  )
}
