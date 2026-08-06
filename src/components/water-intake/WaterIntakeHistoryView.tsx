'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import { ContentPanel } from '@/components/layout/ContentPanel'
import { PageHeader } from '@/components/layout/HabitShell'
import { useHabitContext } from '@/contexts/HabitContext'
import { habitSectionPath } from '@/lib/navigation/habit-routes'
import { ARCHETYPE_PRESENTATION } from '@/lib/presentation/archetype-presentation'
import { PresentationGuidedEmptyState } from '@/lib/presentation/presentation-states'
import { fetchWaterIntakeEntries, type WaterIntakeEntry } from '@/lib/water-intake'
import { supabase } from '@/lib/supabase'

function groupEntriesByDate(entries: WaterIntakeEntry[]): Map<string, WaterIntakeEntry[]> {
  const grouped = new Map<string, WaterIntakeEntry[]>()
  for (const entry of entries) {
    const existing = grouped.get(entry.date) ?? []
    existing.push(entry)
    grouped.set(entry.date, existing)
  }
  return grouped
}

export function WaterIntakeHistoryView() {
  const { habit, habitId } = useHabitContext()
  const [entries, setEntries] = useState<WaterIntakeEntry[]>([])
  const [loading, setLoading] = useState(true)
  const copy = ARCHETYPE_PRESENTATION.water_intake

  const reload = useCallback(async () => {
    if (!habit) {
      return
    }

    setLoading(true)
    try {
      setEntries(await fetchWaterIntakeEntries(supabase, habit.id))
    } catch (error) {
      console.error('fetchWaterIntakeEntries failed', error)
      setEntries([])
    } finally {
      setLoading(false)
    }
  }, [habit])

  useEffect(() => {
    void reload()
  }, [reload])

  const groupedEntries = useMemo(() => groupEntriesByDate(entries), [entries])
  const dailyTotals = useMemo(() => {
    const totals = new Map<string, number>()
    for (const [date, dayEntries] of groupedEntries) {
      totals.set(
        date,
        dayEntries.reduce((sum, entry) => sum + entry.amountOz, 0)
      )
    }
    return totals
  }, [groupedEntries])

  return (
    <>
      <PageHeader
        title="Log history"
        description="Chronological hydration logs grouped by day."
      />

      <ContentPanel
        title="Intake logs"
        description={
          entries.length > 0
            ? `${entries.length} ${entries.length === 1 ? 'entry' : 'entries'} recorded.`
            : undefined
        }
      >
        {loading ? (
          <p style={{ margin: 0, fontSize: 14, color: 'var(--muted-foreground)' }}>Loading…</p>
        ) : entries.length === 0 ? (
          <PresentationGuidedEmptyState
            title={copy.historyEmpty}
            message={copy.historyEmptyHint}
            actionLabel="Go to Overview"
            actionHref={habitSectionPath(habitId, 'overview')}
          />
        ) : (
          <div style={{ display: 'grid', gap: 16 }}>
            {[...groupedEntries.entries()].map(([date, dayEntries]) => (
              <section key={date}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 12,
                    marginBottom: 8,
                  }}
                >
                  <h3 style={{ margin: 0, fontSize: 13, color: 'var(--muted-foreground)' }}>
                    {date}
                  </h3>
                  <span style={{ fontSize: 13, fontWeight: 700 }}>
                    {dailyTotals.get(date) ?? 0} oz total
                  </span>
                </div>
                <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: 8 }}>
                  {dayEntries.map((entry) => (
                    <li
                      key={`${entry.logId}-${entry.performedAt}`}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 12,
                        padding: '10px 12px',
                        borderRadius: 8,
                        border: '1px solid var(--border)',
                        background: 'var(--surface-muted)',
                        fontSize: 14,
                      }}
                    >
                      <span style={{ color: 'var(--muted-foreground)' }}>Intake</span>
                      <span style={{ fontWeight: 600 }}>{entry.amountOz} oz</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </ContentPanel>
    </>
  )
}
