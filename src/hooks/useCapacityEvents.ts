'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import type { CapacityContext, CapacityEvent } from '@/lib/capacity'
import { createSupabaseCapacityEventRepository } from '@/lib/capacity/supabase-capacity-event-repository'
import { supabase } from '@/lib/supabase'

export function useCapacityEvents(userId: string | null, referenceDate: string) {
  const repository = useMemo(() => createSupabaseCapacityEventRepository(supabase), [])
  const [events, setEvents] = useState<CapacityEvent[]>([])
  const [loading, setLoading] = useState(Boolean(userId))

  const reload = useCallback(async () => {
    if (!userId) {
      setEvents([])
      setLoading(false)
      return
    }

    setLoading(true)
    try {
      const nextEvents = await repository.listForUser(userId)
      setEvents(nextEvents)
    } catch (error) {
      console.error('useCapacityEvents reload failed', error)
      setEvents([])
    } finally {
      setLoading(false)
    }
  }, [repository, userId])

  useEffect(() => {
    void reload()
  }, [reload])

  const buildContext = useCallback(
    (habitGoalMap: Record<string, string> = {}): CapacityContext => ({
      referenceDate,
      events,
      habitGoalMap,
    }),
    [events, referenceDate]
  )

  return {
    events,
    loading,
    reload,
    buildContext,
  }
}
