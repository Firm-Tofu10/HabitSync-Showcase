'use client'

import { useCallback, useEffect, useState } from 'react'

import {
  localTrainingIntentStore,
  type TrainingIntent,
} from '@/lib/training-intent'

export function useTrainingIntent(habitId: string, defaultIntent: TrainingIntent = 'IMPROVE') {
  const [intent, setIntentState] = useState<TrainingIntent>(defaultIntent)

  const refresh = useCallback(() => {
    const stored = localTrainingIntentStore.getIntent(habitId)
    setIntentState(stored)
  }, [habitId])

  useEffect(() => {
    refresh()
  }, [refresh])

  const setIntent = useCallback(
    (next: TrainingIntent) => {
      localTrainingIntentStore.setIntent(habitId, next)
      setIntentState(next)
    },
    [habitId]
  )

  return { intent, setIntent, refresh }
}
