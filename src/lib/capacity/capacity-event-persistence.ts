import type { Database } from '@/lib/database.types'

import {
  isCapacityEventStatus,
  isCapacityEventType,
  isCapacityExpectationStrategy,
  type CapacityEvent,
  type CapacityEventStatus,
} from './capacity-event-types'

type CapacityEventRow = Database['public']['Tables']['capacity_events']['Row']

export function mapCapacityEventRowToDomain(row: CapacityEventRow): CapacityEvent {
  const type = row.type
  const status = row.status
  const expectationStrategy = row.expectation_strategy

  if (!isCapacityEventType(type)) {
    throw new Error(`Invalid capacity event type in database row: ${type}`)
  }

  if (!isCapacityEventStatus(status)) {
    throw new Error(`Invalid capacity event status in database row: ${status}`)
  }

  if (!isCapacityExpectationStrategy(expectationStrategy)) {
    throw new Error(
      `Invalid expectation_strategy in database row: ${expectationStrategy}`
    )
  }

  return {
    id: row.id,
    userId: row.user_id,
    type,
    title: row.title,
    startDate: row.start_date,
    endDate: row.end_date,
    status,
    notes: row.notes ?? undefined,
    expectationStrategy,
    affectedHabitIds: row.affected_habit_ids ?? [],
    affectedGoalIds: row.affected_goal_ids ?? [],
    activeHabitIds: row.active_habit_ids ?? [],
    optionalHabitIds: row.optional_habit_ids ?? [],
    createdAt: row.created_at,
    completedAt: row.completed_at ?? undefined,
  }
}

export function mapCapacityEventDomainToInsert(
  input: Omit<CapacityEvent, 'id' | 'createdAt' | 'completedAt'>
): Database['public']['Tables']['capacity_events']['Insert'] {
  return {
    user_id: input.userId,
    type: input.type,
    title: input.title.trim(),
    start_date: input.startDate,
    end_date: input.endDate,
    status: input.status,
    notes: input.notes ?? null,
    expectation_strategy: input.expectationStrategy,
    affected_habit_ids: input.affectedHabitIds,
    affected_goal_ids: input.affectedGoalIds,
    active_habit_ids: input.activeHabitIds,
    optional_habit_ids: input.optionalHabitIds,
  }
}

export function resolveCapacityEventStatusForDate(
  event: Pick<CapacityEvent, 'startDate' | 'endDate' | 'status' | 'completedAt'>,
  referenceDate: string
): CapacityEventStatus {
  if (event.status === 'completed' || event.completedAt) {
    return 'completed'
  }

  if (referenceDate < event.startDate) {
    return 'scheduled'
  }

  if (referenceDate > event.endDate) {
    return 'completed'
  }

  return 'active'
}

export function withResolvedCapacityEventStatus(
  event: CapacityEvent,
  referenceDate: string
): CapacityEvent {
  return {
    ...event,
    status: resolveCapacityEventStatusForDate(event, referenceDate),
  }
}
