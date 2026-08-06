import type { EnergyLevel, FocusLevel, SleepQuality } from './types'

export type DailyContextEntry = {
  /** ISO date YYYY-MM-DD */
  date: string
  habitId: string
  sleepQuality: SleepQuality | null
  focusLevel: FocusLevel | null
  energyLevel: EnergyLevel | null
  gymToday: boolean | null
  updatedAt: string
}

export type DailyContextInput = {
  date: string
  habitId: string
  sleepQuality?: SleepQuality | null
  focusLevel?: FocusLevel | null
  energyLevel?: EnergyLevel | null
  gymToday?: boolean | null
}

export function createDailyContextEntry(input: DailyContextInput): DailyContextEntry {
  return {
    date: input.date,
    habitId: input.habitId,
    sleepQuality: input.sleepQuality ?? null,
    focusLevel: input.focusLevel ?? null,
    energyLevel: input.energyLevel ?? null,
    gymToday: input.gymToday ?? null,
    updatedAt: new Date().toISOString(),
  }
}

export function isDailyContextComplete(entry: DailyContextEntry): boolean {
  return (
    entry.sleepQuality !== null ||
    entry.focusLevel !== null ||
    entry.energyLevel !== null ||
    entry.gymToday !== null
  )
}

export function countFilledContextFields(entry: DailyContextEntry): number {
  let count = 0
  if (entry.sleepQuality !== null) count += 1
  if (entry.focusLevel !== null) count += 1
  if (entry.energyLevel !== null) count += 1
  if (entry.gymToday !== null) count += 1
  return count
}
