import type { ActivityArchetypeId } from '@/lib/archetypes/types'

import {
  isHabitSectionVisible,
  resolveHabitArchetypeId,
} from './archetype-route-policy'

export type HabitSection =
  | 'overview'
  | 'analytics'
  | 'history'
  | 'import'
  | 'settings'

const ALL_HABIT_SECTIONS: Array<{
  id: HabitSection
  label: string
  description: string
}> = [
  {
    id: 'overview',
    label: 'Overview',
    description: 'Habit summary and category snapshots',
  },
  {
    id: 'analytics',
    label: 'Analytics',
    description: 'Personal bests and trends',
  },
  {
    id: 'history',
    label: 'History',
    description: 'Session history',
  },
  {
    id: 'import',
    label: 'Import',
    description: 'Kovaaks CSV import',
  },
  {
    id: 'settings',
    label: 'Settings',
    description: 'Habit configuration',
  },
]

export const HABIT_SECTIONS = ALL_HABIT_SECTIONS

const SECTION_LABEL_OVERRIDES: Partial<
  Record<ActivityArchetypeId, Partial<Record<HabitSection, { label: string; description: string }>>>
> = {
  water_intake: {
    overview: {
      label: 'Overview',
      description: 'Hydration status, coaching, and quick logging',
    },
    history: {
      label: 'Log history',
      description: 'Chronological water intake logs',
    },
    settings: {
      label: 'Settings',
      description: 'Daily goal and habit configuration',
    },
  },
  sleep: {
    overview: {
      label: 'Overview',
      description: 'Sleep logging and recent nights',
    },
    history: {
      label: 'Log history',
      description: 'Chronological sleep duration logs',
    },
    settings: {
      label: 'Settings',
      description: 'Nightly goal and habit configuration',
    },
  },
  learning: {
    overview: {
      label: 'Overview',
      description: 'Study progress, Health, and logging',
    },
    history: {
      label: 'Study history',
      description: 'Chronological study log history',
    },
    settings: {
      label: 'Settings',
      description: 'Weekly study goal and habit configuration',
    },
  },
}

export function getHabitSectionsForArchetype(
  archetypeId: ActivityArchetypeId | string | null | undefined
): typeof ALL_HABIT_SECTIONS {
  const resolvedId = resolveHabitArchetypeId(archetypeId)
  const overrides = SECTION_LABEL_OVERRIDES[resolvedId] ?? {}

  return ALL_HABIT_SECTIONS.filter((section) =>
    isHabitSectionVisible(resolvedId, section.id)
  ).map((section) => {
    const override = overrides[section.id]
    return override ? { ...section, ...override } : section
  })
}

function normalizeHabitId(habitId: string): string {
  const normalized = habitId.trim()
  if (!normalized) {
    throw new Error('habitId is required for habit navigation')
  }
  return encodeURIComponent(normalized)
}

/** Canonical habit entry — redirects to overview via `app/habit/[habitId]/page.tsx`. */
export function habitRootPath(habitId: string): string {
  return `/habit/${normalizeHabitId(habitId)}`
}

export function habitSectionPath(
  habitId: string,
  section: HabitSection = 'overview'
): string {
  return `${habitRootPath(habitId)}/${section}`
}

export function isHabitSection(value: string): value is HabitSection {
  return HABIT_SECTIONS.some((section) => section.id === value)
}

/** Resolve a dashboard/platform summary id to a validated overview href. */
export function habitOverviewPath(
  habitId: string,
  knownHabitIds?: ReadonlySet<string> | readonly string[]
): string | null {
  const normalized = habitId.trim()
  if (!normalized) {
    return null
  }

  if (knownHabitIds) {
    const allowed =
      knownHabitIds instanceof Set
        ? knownHabitIds
        : new Set(knownHabitIds)
    if (!allowed.has(normalized)) {
      return null
    }
  }

  return habitSectionPath(normalized, 'overview')
}
