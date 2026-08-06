import type { Database } from '@/lib/database.types'

type HabitRow = Database['public']['Tables']['habits']['Row']

/** Habits with `is_active === false` are retired from active dashboard surfaces. */
export function isHabitActiveForDashboard(
  habit: Pick<HabitRow, 'is_active'>
): boolean {
  return habit.is_active !== false
}

export function filterHabitsActiveForDashboard<
  THabit extends Pick<HabitRow, 'is_active'>
>(habits: readonly THabit[]): THabit[] {
  return habits.filter(isHabitActiveForDashboard)
}

export function filterSummariesForActiveHabits<
  TSummary extends { habitId: string },
  THabit extends Pick<HabitRow, 'id' | 'is_active'>
>(summaries: readonly TSummary[], habits: readonly THabit[]): TSummary[] {
  const activeIds = new Set(
    filterHabitsActiveForDashboard(habits).map((habit) => habit.id)
  )

  return summaries.filter((summary) => activeIds.has(summary.habitId))
}
