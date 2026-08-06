/**
 * Presentation helpers for Today's Context — dashboard status bar only.
 * Does not own capacity, time, or vacation domain logic.
 */

import {
  listActiveCapacityEvents,
  presentCapacityEventTypeLabel,
  resolvePrimaryActiveCapacityEvent,
  type CapacityContext,
} from '@/lib/capacity'

/** Long weekday date for Focus header supporting text, e.g. "Tuesday, July 28". */
export function formatTodaysFocusHeaderDate(dateKey: string): string {
  const date = new Date(`${dateKey}T12:00:00Z`)
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

/** Compact date for the context status row. */
export function formatTodaysContextDate(dateKey: string): string {
  return formatTodaysFocusHeaderDate(dateKey)
}

/**
 * Effective capacity for today's context bar.
 * Vacation is reported separately — non-vacation active events label capacity;
 * otherwise capacity is Normal.
 */
export function presentTodaysContextCapacity(context: CapacityContext): string {
  const primary = resolvePrimaryActiveCapacityEvent(context)
  if (!primary || primary.type === 'vacation') {
    return 'Normal'
  }
  return presentCapacityEventTypeLabel(primary.type)
}

export function presentTodaysContextVacation(context: CapacityContext): {
  active: boolean
  label: string
} {
  const vacationActive = listActiveCapacityEvents(
    context.events,
    context.referenceDate
  ).some((event) => event.type === 'vacation')

  return {
    active: vacationActive,
    label: vacationActive ? 'On' : 'Off',
  }
}

