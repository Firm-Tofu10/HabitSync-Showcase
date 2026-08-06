import { normalizeAlphaPortfolioName } from '@/lib/alpha/alpha-portfolio-config'

/** Habits that remain Expected (active) during vacation by default. */
export const ALPHA_VACATION_EXPECTED_HABIT_NAMES = [
  'Boot.dev',
  'Water Intake',
  'Sleep',
] as const

/**
 * Habits surfaced in Dashboard Optional by default (paused for engines —
 * identical to Hidden except visibility).
 */
export const ALPHA_VACATION_OPTIONAL_HABIT_NAMES = [
  'Reading / Audiobooks',
  'Podcasts',
  'Aim Training',
] as const

/** @deprecated Prefer {@link ALPHA_VACATION_EXPECTED_HABIT_NAMES}. */
export const ALPHA_VACATION_ACTIVE_HABIT_NAMES = ALPHA_VACATION_EXPECTED_HABIT_NAMES

export const ALPHA_VACATION_PAUSED_HABIT_NAMES = [
  'HabitSync Development',
  'TraderForge',
  'KeyPass',
  'SQL Practice',
  'Rock Climbing',
] as const

export type VacationPresentationChoice = 'expected' | 'optional' | 'hidden'

export type VacationActiveHabitOption = {
  habitId: string
  habitName: string
  /** @deprecated Use {@link defaultChoice}. */
  defaultActive: boolean
  defaultChoice: VacationPresentationChoice
}

function normalizeHabitName(name: string): string {
  return normalizeAlphaPortfolioName(name)
}

function defaultChoiceForHabitName(name: string): VacationPresentationChoice {
  const normalized = normalizeHabitName(name)
  if (
    ALPHA_VACATION_EXPECTED_HABIT_NAMES.some(
      (entry) => normalizeHabitName(entry) === normalized
    )
  ) {
    return 'expected'
  }
  if (
    ALPHA_VACATION_OPTIONAL_HABIT_NAMES.some(
      (entry) => normalizeHabitName(entry) === normalized
    )
  ) {
    return 'optional'
  }
  return 'hidden'
}

export function resolveVacationActiveHabitOptions(
  habits: readonly { id: string; name: string; is_active?: boolean | null }[]
): VacationActiveHabitOption[] {
  return habits
    .filter((habit) => habit.is_active !== false)
    .map((habit) => {
      const defaultChoice = defaultChoiceForHabitName(habit.name)
      return {
        habitId: habit.id,
        habitName: habit.name,
        defaultChoice,
        defaultActive: defaultChoice === 'expected',
      }
    })
    .sort((left, right) => left.habitName.localeCompare(right.habitName))
}

export function buildDefaultVacationActiveHabitIds(
  habits: readonly { id: string; name: string; is_active?: boolean | null }[]
): string[] {
  return resolveVacationActiveHabitOptions(habits)
    .filter((option) => option.defaultChoice === 'expected')
    .map((option) => option.habitId)
}

export function buildDefaultVacationOptionalHabitIds(
  habits: readonly { id: string; name: string; is_active?: boolean | null }[]
): string[] {
  return resolveVacationActiveHabitOptions(habits)
    .filter((option) => option.defaultChoice === 'optional')
    .map((option) => option.habitId)
}

export function buildVacationPresentationSelection(
  options: readonly VacationActiveHabitOption[]
): Record<string, VacationPresentationChoice> {
  return Object.fromEntries(
    options.map((option) => [option.habitId, option.defaultChoice])
  )
}

export function partitionVacationPresentationSelection(
  selection: Readonly<Record<string, VacationPresentationChoice>>,
  habitIds: readonly string[]
): { activeHabitIds: string[]; optionalHabitIds: string[] } {
  const activeHabitIds: string[] = []
  const optionalHabitIds: string[] = []

  for (const habitId of habitIds) {
    const choice = selection[habitId] ?? 'hidden'
    if (choice === 'expected') {
      activeHabitIds.push(habitId)
    } else if (choice === 'optional') {
      optionalHabitIds.push(habitId)
    }
  }

  return { activeHabitIds, optionalHabitIds }
}

export function isAlphaVacationPausedHabitName(habitName: string): boolean {
  const normalized = normalizeHabitName(habitName)
  return ALPHA_VACATION_PAUSED_HABIT_NAMES.some(
    (name) => normalizeHabitName(name) === normalized
  )
}
