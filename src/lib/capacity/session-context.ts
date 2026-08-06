import type { CapacityEvent } from './capacity-event-types'
import { listActiveCapacityEvents } from './resolve-capacity-context'

export const SESSION_CONTEXT_VALUES = ['deliberate', 'maintenance', 'experimental'] as const

export type SessionContext = (typeof SESSION_CONTEXT_VALUES)[number]

export const LOG_SESSION_CONTEXT_METADATA_KEY = 'sessionContext'

export function isSessionContext(value: unknown): value is SessionContext {
  return (
    value === 'deliberate' ||
    value === 'maintenance' ||
    value === 'experimental'
  )
}

/**
 * Resolves optional session context metadata for a new log row.
 * During an active vacation, habits listed in active_habit_ids receive maintenance context.
 */
export function resolveSessionContextForLog(input: {
  habitId: string
  performedDateKey: string
  events: readonly CapacityEvent[]
}): SessionContext | undefined {
  const activeEvents = listActiveCapacityEvents(input.events, input.performedDateKey)

  for (const event of activeEvents) {
    if (event.activeHabitIds.includes(input.habitId)) {
      return 'maintenance'
    }
  }

  return undefined
}

export function mergeLogMetadataWithSessionContext<T extends Record<string, unknown>>(
  metadata: T,
  sessionContext?: SessionContext
): T {
  if (!sessionContext) {
    return metadata
  }

  return {
    ...metadata,
    [LOG_SESSION_CONTEXT_METADATA_KEY]: sessionContext,
  }
}

export function readSessionContextFromLogMetadata(
  metadata: unknown
): SessionContext | undefined {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    return undefined
  }

  const value = (metadata as Record<string, unknown>)[LOG_SESSION_CONTEXT_METADATA_KEY]
  return isSessionContext(value) ? value : undefined
}
