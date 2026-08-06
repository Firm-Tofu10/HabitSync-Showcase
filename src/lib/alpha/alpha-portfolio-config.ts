import type { ActivityArchetypeId } from '@/lib/archetypes/types'

import { buildAlphaPortfolioCadence, type AlphaCadencePreset } from './cadence'

export type AlphaPortfolioArchetypeKind =
  | 'learning'
  | 'water_intake'
  | 'sleep'
  | 'aim_training'
  | 'simple_checkoff'

export type AlphaPortfolioHabitSpec = {
  name: string
  archetype: AlphaPortfolioArchetypeKind
  cadence: AlphaCadencePreset
  /** Match legacy habit rows during migration (case-insensitive). */
  legacyNames?: readonly string[]
  notes?: string
}

export type AlphaPortfolioCompletionGroupSpec = {
  name: string
  rule: 'complete_any_one'
  memberHabitNames: readonly string[]
}

export type AlphaPortfolioGoalSpec = {
  title: string
  description: string
  displayOrder: number
  habits: readonly AlphaPortfolioHabitSpec[]
  completionGroups?: readonly AlphaPortfolioCompletionGroupSpec[]
}

export const ALPHA_PORTFOLIO_GOALS: readonly AlphaPortfolioGoalSpec[] = [
  {
    title: 'Cybersecurity Career',
    description:
      'Become employable for a cybersecurity/software internship by early 2027.',
    displayOrder: 0,
    habits: [
      { name: 'Boot.dev', archetype: 'learning', cadence: 'daily' },
      {
        name: 'HabitSync Development',
        archetype: 'learning',
        cadence: 'daily',
        legacyNames: ['Cybersecurity Development', 'HabitSync'],
      },
      { name: 'TraderForge', archetype: 'learning', cadence: 'weekly' },
      { name: 'KeyPass', archetype: 'learning', cadence: 'weekly' },
      {
        name: 'SQL Practice',
        archetype: 'learning',
        cadence: 'weekly',
        legacyNames: ['SQL'],
        notes: 'Placeholder — historical data can begin when ready.',
      },
    ],
    completionGroups: [
      {
        name: 'Project Work',
        rule: 'complete_any_one',
        memberHabitNames: ['HabitSync Development', 'TraderForge', 'KeyPass'],
      },
    ],
  },
  {
    title: 'Physical Fitness',
    description: 'Sustain energy and physical capacity supporting employability pursuit.',
    displayOrder: 1,
    habits: [
      {
        name: 'Water Intake',
        archetype: 'water_intake',
        cadence: 'daily',
        legacyNames: ['Water'],
      },
      { name: 'Gym', archetype: 'simple_checkoff', cadence: 'weekly' },
      {
        name: 'Rock Climbing',
        archetype: 'simple_checkoff',
        cadence: 'weekly',
        notes:
          'Temporary Outcome Logging (Did you climb today?) until Climbing Performance adapter ships.',
      },
      {
        name: 'Aim Training',
        archetype: 'aim_training',
        cadence: 'daily',
      },
    ],
  },
  {
    title: 'Personal Wellbeing',
    description: 'Sustainable routines for focus, rest, and work readiness.',
    displayOrder: 2,
    habits: [
      { name: 'Reading / Audiobooks', archetype: 'simple_checkoff', cadence: 'daily' },
      { name: 'Podcasts', archetype: 'simple_checkoff', cadence: 'daily' },
      { name: 'Sleep', archetype: 'sleep', cadence: 'daily' },
      { name: 'Pack Lunch', archetype: 'simple_checkoff', cadence: 'workdays' },
      {
        name: 'On Time to Work',
        archetype: 'simple_checkoff',
        cadence: 'workdays',
        legacyNames: ['On-Time for Work'],
      },
    ],
  },
] as const

export function resolveAlphaPortfolioArchetypeId(
  kind: AlphaPortfolioArchetypeKind
): ActivityArchetypeId {
  if (kind === 'simple_checkoff') {
    return 'custom'
  }
  return kind
}

export function listAlphaPortfolioHabitSpecs(): AlphaPortfolioHabitSpec[] {
  return ALPHA_PORTFOLIO_GOALS.flatMap((goal) => [...goal.habits])
}

export function buildAlphaPortfolioArchetypeConfig(
  kind: AlphaPortfolioArchetypeKind,
  cadence: AlphaCadencePreset
): Record<string, unknown> {
  const archetypeId = resolveAlphaPortfolioArchetypeId(kind)
  const portfolioCadence = buildAlphaPortfolioCadence(cadence)

  return {
    archetypeId,
    portfolioCadence,
  }
}

export function normalizeAlphaPortfolioName(value: string): string {
  return value.trim().toLowerCase()
}

export function findAlphaPortfolioHabitSpecByName(
  habitName: string
): AlphaPortfolioHabitSpec | null {
  const normalized = normalizeAlphaPortfolioName(habitName)

  for (const spec of listAlphaPortfolioHabitSpecs()) {
    if (normalizeAlphaPortfolioName(spec.name) === normalized) {
      return spec
    }
    for (const legacyName of spec.legacyNames ?? []) {
      if (normalizeAlphaPortfolioName(legacyName) === normalized) {
        return spec
      }
    }
  }

  return null
}
