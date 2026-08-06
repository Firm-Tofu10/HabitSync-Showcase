'use client'

import { HabitProvider } from '@/contexts/HabitContext'
import type { ActivityArchetypeId } from '@/lib/archetypes/types'
import { resolveHabitArchetypeId } from '@/lib/navigation/archetype-route-policy'

import { SimpleCheckoffForm } from '@/components/checkoff/SimpleCheckoffForm'
import { StudyLogForm } from '@/components/learning/StudyLogForm'
import { LoggingWithNotToday } from '@/components/logging/LoggingWithNotToday'
import { NotTodayOutcomeControl } from '@/components/logging/NotTodayOutcomeControl'
import { SleepLogQuickForm } from '@/components/sleep/SleepLogQuickForm'
import { WaterLogQuickForm } from '@/components/water-intake/WaterLogQuickForm'

function DashboardHabitLogContent({
  archetypeId,
  onLogged,
}: {
  archetypeId: ActivityArchetypeId
  onLogged?: () => void
}) {
  switch (archetypeId) {
    case 'water_intake':
      return (
        <LoggingWithNotToday onLogged={onLogged}>
          <WaterLogQuickForm onLogged={onLogged} inline />
        </LoggingWithNotToday>
      )
    case 'sleep':
      return (
        <LoggingWithNotToday onLogged={onLogged}>
          <SleepLogQuickForm onLogged={onLogged} inline />
        </LoggingWithNotToday>
      )
    case 'learning':
      return (
        <LoggingWithNotToday onLogged={onLogged}>
          <StudyLogForm onLogged={onLogged} />
        </LoggingWithNotToday>
      )
    case 'custom':
      return <SimpleCheckoffForm onLogged={onLogged} />
    case 'aim_training':
    default:
      return <NotTodayOutcomeControl onLogged={onLogged} />
  }
}

/**
 * Provides habit-scoped context so dashboard cards can reuse overview logging forms
 * without duplicating canonical write pipelines.
 *
 * Temporal ownership: must mount under an existing CTRB (Home Personalization tree).
 * Does not create a separate temporal owner — logging forms consume CTC via
 * {@link useLoggingPerformedDateDefaults} / HabitProvider.
 */
export function DashboardHabitLogBridge({
  habitId,
  archetypeId,
  onLogged,
}: {
  habitId: string
  archetypeId: ActivityArchetypeId | string | null | undefined
  onLogged?: () => void
}) {
  const resolvedArchetypeId = resolveHabitArchetypeId(archetypeId)

  return (
    <HabitProvider habitId={habitId}>
      <DashboardHabitLogContent archetypeId={resolvedArchetypeId} onLogged={onLogged} />
    </HabitProvider>
  )
}
