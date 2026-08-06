export {
  CAPACITY_EVENT_STATUSES,
  CAPACITY_EVENT_TYPES,
  CAPACITY_EXPECTATION_STRATEGIES,
  CapacityEventDomainError,
  CapacityEventNotFoundError,
  presentCapacityEventTypeLabel,
  validateCapacityEventInput,
  type CapacityEvent,
  type CapacityEventStatus,
  type CapacityEventType,
  type CapacityExpectationStrategy,
  type CreateCapacityEventInput,
  type UpdateCapacityEventInput,
} from './capacity-event-types'

export {
  mapCapacityEventRowToDomain,
  resolveCapacityEventStatusForDate,
  withResolvedCapacityEventStatus,
} from './capacity-event-persistence'

export {
  createInMemoryCapacityEventRepository,
  type CapacityEventRepository,
} from './capacity-event-repository'

export { createSupabaseCapacityEventRepository } from './supabase-capacity-event-repository'

export {
  buildDefaultVacationActiveHabitIds,
  buildDefaultVacationOptionalHabitIds,
  buildVacationPresentationSelection,
  isAlphaVacationPausedHabitName,
  partitionVacationPresentationSelection,
  resolveVacationActiveHabitOptions,
  ALPHA_VACATION_ACTIVE_HABIT_NAMES,
  ALPHA_VACATION_EXPECTED_HABIT_NAMES,
  ALPHA_VACATION_OPTIONAL_HABIT_NAMES,
  ALPHA_VACATION_PAUSED_HABIT_NAMES,
  type VacationActiveHabitOption,
  type VacationPresentationChoice,
} from './vacation-active-habits'

export {
  LOG_SESSION_CONTEXT_METADATA_KEY,
  SESSION_CONTEXT_VALUES,
  mergeLogMetadataWithSessionContext,
  readSessionContextFromLogMetadata,
  resolveSessionContextForLog,
  type SessionContext,
} from './session-context'

export {
  countPausedHabitsInContext,
  formatCapacityDateLabel,
  formatCapacityEventDateRange,
  isHabitExpectationPausedByCapacity,
  listActiveCapacityEvents,
  listScheduledCapacityEvents,
  presentCapacityBannerCopy,
  presentGoalHealthCapacitySummary,
  presentHabitCapacityDetailLine,
  presentHabitCapacityFocusLine,
  resolveHabitCapacityState,
  resolveHabitVacationDateKeys,
  resolvePrimaryActiveCapacityEvent,
  buildVacationCapacityEventInput,
  isHabitVacationOptionalPresentation,
  listVacationOptionalHabitIds,
  type CapacityContext,
  type HabitCapacityState,
  type VacationScheduleInput,
} from './resolve-capacity-context'

export {
  filterHabitIdsForDashboardExpectations,
  isHabitCadenceExpectedOnDashboardToday,
  isHabitCommitmentExpectedToday,
} from './dashboard-capacity'
