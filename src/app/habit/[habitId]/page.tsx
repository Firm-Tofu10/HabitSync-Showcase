import { redirect } from 'next/navigation'

import { habitSectionPath } from '@/lib/navigation/habit-routes'

export default async function HabitIndexPage({
  params,
}: {
  params: Promise<{ habitId: string }>
}) {
  const { habitId } = await params
  redirect(habitSectionPath(habitId, 'overview'))
}
