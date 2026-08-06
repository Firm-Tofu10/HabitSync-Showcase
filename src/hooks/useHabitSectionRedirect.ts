'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

import { useHabitContext } from '@/contexts/HabitContext'
import {
  getUnsupportedSectionRedirect,
  resolveHabitArchetypeId,
} from '@/lib/navigation/archetype-route-policy'
import type { HabitSection } from '@/lib/navigation/habit-routes'

/**
 * Redirects away from habit sections that are unsupported for the current archetype.
 * Returns true while a redirect is pending or in progress.
 */
export function useHabitSectionRedirect(section: HabitSection): boolean {
  const { habit, habitId } = useHabitContext()
  const router = useRouter()
  const archetypeId = resolveHabitArchetypeId(habit?.activity_archetype_id)
  const redirectTo = getUnsupportedSectionRedirect(archetypeId, section, habitId)

  useEffect(() => {
    if (redirectTo) {
      router.replace(redirectTo)
    }
  }, [redirectTo, router])

  return redirectTo !== null
}
