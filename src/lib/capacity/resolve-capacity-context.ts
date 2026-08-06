import { subtractDays } from '@/lib/human-performance/training-dates'

import {
  resolveCapacityEventStatusForDate,
  withResolvedCapacityEventStatus,
} from './capacity-event-persistence'
import {
  presentCapacityEventTypeLabel,
  type CapacityEvent,
  type CapacityEventType,
  type CapacityExpectationStrategy,
} from './capacity-event-types'

export type CapacityContext = {
  referenceDate: string
  events: readonly CapacityEvent[]
  habitGoalMap: Readonly<Record<string, string>>
}

export type HabitCapacityState = {
  isPaused: boolean
  isReduced: boolean
  event: CapacityEvent | null
  expectationStrategy: CapacityExpectationStrategy | null
}

export function listActiveCapacityEvents(
  events: readonly CapacityEvent[],
  referenceDate: string
): CapacityEvent[] {
  return events
    .map((event) => withResolvedCapacityEventStatus(event, referenceDate))
    .filter((event) => event.status === 'active')
}

export function listScheduledCapacityEvents(
  events: readonly CapacityEvent[],
  referenceDate: string
): CapacityEvent[] {
  return events
    .map((event) => withResolvedCapacityEventStatus(event, referenceDate))
    .filter((event) => event.status === 'scheduled')
}

export function resolvePrimaryActiveCapacityEvent(
  context: CapacityContext
): CapacityEvent | null {
  const active = listActiveCapacityEvents(context.events, context.referenceDate)
  return active[0] ?? null
}

function isHabitInAffectedScope(
  habitId: string,
  event: CapacityEvent,
  habitGoalId: string | undefined
): boolean {
  if (event.activeHabitIds.includes(habitId)) {
    return false
  }

  if (event.affectedHabitIds.length > 0) {
    return event.affectedHabitIds.includes(habitId)
  }

  if (event.affectedGoalIds.length > 0) {
    return habitGoalId ? event.affectedGoalIds.includes(habitGoalId) : false
  }

  return true
}

export function resolveHabitCapacityState(
  habitId: string,
  context: CapacityContext
): HabitCapacityState {
  const habitGoalId = context.habitGoalMap[habitId]
  const activeEvents = listActiveCapacityEvents(context.events, context.referenceDate)

  for (const event of activeEvents) {
    if (!isHabitInAffectedScope(habitId, event, habitGoalId)) {
      continue
    }

    if (event.expectationStrategy === 'pause') {
      return {
        isPaused: true,
        isReduced: false,
        event,
        expectationStrategy: 'pause',
      }
    }

    return {
      isPaused: false,
      isReduced: true,
      event,
      expectationStrategy: 'reduce',
    }
  }

  return {
    isPaused: false,
    isReduced: false,
    event: null,
    expectationStrategy: null,
  }
}

export function isHabitExpectationPausedByCapacity(
  habitId: string,
  context: CapacityContext
): boolean {
  return resolveHabitCapacityState(habitId, context).isPaused
}

function enumerateDateKeysInRange(startDate: string, endDate: string): string[] {
  const keys: string[] = []
  let cursor = startDate
  // Capacity ranges are days-to-weeks long — a simple day-by-day walk is fine.
  while (cursor <= endDate) {
    keys.push(cursor)
    cursor = subtractDays(cursor, -1)
  }
  return keys
}

/**
 * Date keys where this habit's expectation was paused by a capacity event —
 * Consistency Contract C9 (Vacation is a system-generated event, distinct
 * from user evidence, that preserves streak continuity without fabricating
 * completion).
 *
 * Considers every `pause`-strategy event scoped to the habit regardless of
 * the event's *current* status (scheduled/active/completed) — streak
 * history must stay vacation-transparent even after an event completes, not
 * just while it is active today. `reduce`-strategy events are excluded:
 * they lower a target rather than suspending evaluation, a distinct concept
 * the canonical streak does not model.
 */
export function resolveHabitVacationDateKeys(
  habitId: string,
  context: CapacityContext
): string[] {
  const habitGoalId = context.habitGoalMap[habitId]
  const dateKeys = new Set<string>()

  for (const event of context.events) {
    if (event.expectationStrategy !== 'pause') {
      continue
    }
    if (!isHabitInAffectedScope(habitId, event, habitGoalId)) {
      continue
    }
    for (const dateKey of enumerateDateKeysInRange(event.startDate, event.endDate)) {
      dateKeys.add(dateKey)
    }
  }

  return [...dateKeys].sort((left, right) => left.localeCompare(right))
}

export function formatCapacityEventDateRange(event: CapacityEvent): string {
  const start = formatCapacityDateLabel(event.startDate)
  const end = formatCapacityDateLabel(event.endDate)
  return `${start} – ${end}`
}

export function formatCapacityDateLabel(dateKey: string): string {
  const date = new Date(`${dateKey}T12:00:00Z`)
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

/**
 * Consistency Contract § Vacation: paused expectations preserve streak
 * continuity without fabricating completion — the copy says so explicitly
 * rather than leaving users to wonder whether a pause will reset their
 * streak when they resume.
 */
export function presentHabitCapacityDetailLine(
  state: HabitCapacityState
): string | null {
  if (!state.event) {
    return null
  }

  const eventLabel = presentCapacityEventTypeLabel(state.event.type)

  if (state.isPaused) {
    const until = formatCapacityDateLabel(state.event.endDate)
    const mode =
      state.event.type === 'vacation'
        ? 'Vacation Mode'
        : presentCapacityEventTypeLabel(state.event.type)
    return `${mode} until ${until}. Expectations paused — streak preserved.`
  }

  if (state.isReduced) {
    return `${eventLabel} temporarily reduces this expectation.`
  }

  return null
}

export function presentHabitCapacityFocusLine(
  state: HabitCapacityState
): string | null {
  if (!state.event || !state.isPaused) {
    return null
  }

  const mode =
    state.event.type === 'vacation'
      ? 'Vacation Mode'
      : presentCapacityEventTypeLabel(state.event.type)
  return `Paused during ${mode}`
}

export function presentCapacityBannerCopy(event: CapacityEvent): {
  title: string
  dateRange: string
  message: string
} {
  const title =
    event.type === 'vacation'
      ? 'Vacation Mode'
      : `${presentCapacityEventTypeLabel(event.type)} active`

  return {
    title,
    dateRange: formatCapacityEventDateRange(event),
    message: 'Some habit expectations are temporarily paused. Streak preserved.',
  }
}

export function presentGoalHealthCapacitySummary(
  context: CapacityContext,
  pausedHabitCount: number
): string | null {
  const primary = resolvePrimaryActiveCapacityEvent(context)
  if (!primary || pausedHabitCount === 0) {
    return null
  }

  const eventLabel = presentCapacityEventTypeLabel(primary.type)
  return `${eventLabel} currently pauses some expectations.`
}

export type VacationScheduleInput = {
  userId: string
  title?: string
  startDate: string
  endDate: string
  notes?: string
  activeHabitIds?: string[]
  /** Presentation-only Optional habits (engine-identical to Hidden). */
  optionalHabitIds?: string[]
}

export function buildVacationCapacityEventInput(input: VacationScheduleInput) {
  const activeHabitIds = input.activeHabitIds ?? []
  const activeSet = new Set(activeHabitIds)
  // Expected wins if a habit is listed in both (defensive).
  const optionalHabitIds = (input.optionalHabitIds ?? []).filter((id) => !activeSet.has(id))

  return {
    userId: input.userId,
    type: 'vacation' as const,
    title: input.title?.trim() || 'Vacation',
    startDate: input.startDate,
    endDate: input.endDate,
    notes: input.notes,
    expectationStrategy: 'pause' as const,
    affectedHabitIds: [] as string[],
    affectedGoalIds: [] as string[],
    activeHabitIds,
    optionalHabitIds,
  }
}

/**
 * Habit IDs marked Vacation Optional for presentation.
 * These remain capacity-paused (same as Hidden) — never Expected.
 */
export function listVacationOptionalHabitIds(context: CapacityContext): string[] {
  const activeEvents = listActiveCapacityEvents(context.events, context.referenceDate)
  const ids = new Set<string>()

  for (const event of activeEvents) {
    const expected = new Set(event.activeHabitIds)
    for (const habitId of event.optionalHabitIds ?? []) {
      if (!expected.has(habitId)) {
        ids.add(habitId)
      }
    }
  }

  return [...ids]
}

export function isHabitVacationOptionalPresentation(
  habitId: string,
  context: CapacityContext
): boolean {
  return listVacationOptionalHabitIds(context).includes(habitId)
}

export function countPausedHabitsInContext(
  habitIds: readonly string[],
  context: CapacityContext
): number {
  return habitIds.filter((habitId) => isHabitExpectationPausedByCapacity(habitId, context)).length
}

export function isCapacityEventType(value: string): value is CapacityEventType {
  return (
    value === 'vacation' ||
    value === 'injury' ||
    value === 'travel' ||
    value === 'busy_period' ||
    value === 'custom'
  )
}
