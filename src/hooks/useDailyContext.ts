'use client'

import { useCallback, useEffect, useState } from 'react'

import { useCanonicalTemporalContext } from '@/contexts/CanonicalTemporalContext'
import type { DailyContextEntry, DailyContextInput } from '@/lib/human-performance'
import { localDailyContextStore } from '@/lib/human-performance'

export function useDailyContext(habitId: string) {
  const { presentationReferenceDate } = useCanonicalTemporalContext()
  const [entries, setEntries] = useState<DailyContextEntry[]>([])
  const [todayEntry, setTodayEntry] = useState<DailyContextEntry | null>(null)

  const refresh = useCallback(() => {
    const all = localDailyContextStore.listEntries(habitId)
    setEntries(all)
    setTodayEntry(localDailyContextStore.getEntry(habitId, presentationReferenceDate))
  }, [habitId, presentationReferenceDate])

  useEffect(() => {
    refresh()
  }, [refresh])

  const saveToday = useCallback(
    (input: Omit<DailyContextInput, 'habitId' | 'date'>) => {
      localDailyContextStore.saveEntry({
        ...input,
        habitId,
        date: presentationReferenceDate,
      })
      refresh()
    },
    [habitId, presentationReferenceDate, refresh]
  )

  return { entries, todayEntry, saveToday, refresh }
}
