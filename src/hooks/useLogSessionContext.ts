'use client'

import { useCallback } from 'react'

import {
  resolveSessionContextForLog,
  type SessionContext,
} from '@/lib/capacity/session-context'

import { useCapacityEvents } from './useCapacityEvents'

export function useLogSessionContext(userId: string | null, calendarTodayDateKey: string) {
  const { events } = useCapacityEvents(userId, calendarTodayDateKey)

  const resolveForLog = useCallback(
    (habitId: string, performedDateKey: string): SessionContext | undefined =>
      resolveSessionContextForLog({
        habitId,
        performedDateKey,
        events,
      }),
    [events]
  )

  return { resolveForLog, events }
}
