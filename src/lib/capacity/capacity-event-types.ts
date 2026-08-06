export const CAPACITY_EVENT_TYPES = [
  'vacation',
  'injury',
  'travel',
  'busy_period',
  'custom',
] as const

export type CapacityEventType = (typeof CAPACITY_EVENT_TYPES)[number]

export const CAPACITY_EVENT_STATUSES = ['scheduled', 'active', 'completed'] as const

export type CapacityEventStatus = (typeof CAPACITY_EVENT_STATUSES)[number]

export const CAPACITY_EXPECTATION_STRATEGIES = ['pause', 'reduce'] as const

export type CapacityExpectationStrategy = (typeof CAPACITY_EXPECTATION_STRATEGIES)[number]

export type CapacityEvent = {
  id: string
  userId: string
  type: CapacityEventType
  title: string
  startDate: string
  endDate: string
  status: CapacityEventStatus
  notes?: string
  expectationStrategy: CapacityExpectationStrategy
  /** Explicit pause targets. Empty with empty goals = portfolio-wide pause. */
  affectedHabitIds: string[]
  /** Pause all habits in these goals. */
  affectedGoalIds: string[]
  /** Habits that remain active even when the event would otherwise pause them. */
  activeHabitIds: string[]
  /**
   * Presentation-only: paused habits surfaced in Dashboard Optional.
   * Engine semantics match Hidden — never consulted by capacity pause resolution.
   */
  optionalHabitIds: string[]
  createdAt: string
  completedAt?: string
}

export type CreateCapacityEventInput = {
  userId: string
  type: CapacityEventType
  title: string
  startDate: string
  endDate: string
  notes?: string
  expectationStrategy: CapacityExpectationStrategy
  affectedHabitIds?: string[]
  affectedGoalIds?: string[]
  activeHabitIds?: string[]
  optionalHabitIds?: string[]
}

export type UpdateCapacityEventInput = Partial<
  Omit<CreateCapacityEventInput, 'userId'>
> & {
  status?: CapacityEventStatus
  completedAt?: string | null
}

export class CapacityEventDomainError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CapacityEventDomainError'
  }
}

export class CapacityEventNotFoundError extends Error {
  constructor(id: string) {
    super(`Capacity event not found: ${id}`)
    this.name = 'CapacityEventNotFoundError'
  }
}

export function isCapacityEventType(value: string): value is CapacityEventType {
  return (CAPACITY_EVENT_TYPES as readonly string[]).includes(value)
}

export function isCapacityEventStatus(value: string): value is CapacityEventStatus {
  return (CAPACITY_EVENT_STATUSES as readonly string[]).includes(value)
}

export function isCapacityExpectationStrategy(
  value: string
): value is CapacityExpectationStrategy {
  return (CAPACITY_EXPECTATION_STRATEGIES as readonly string[]).includes(value)
}

export function validateCapacityEventInput(input: CreateCapacityEventInput): void {
  if (!input.userId.trim()) {
    throw new CapacityEventDomainError('userId is required')
  }

  if (!input.title.trim()) {
    throw new CapacityEventDomainError('title is required')
  }

  if (!input.startDate || !input.endDate) {
    throw new CapacityEventDomainError('startDate and endDate are required')
  }

  if (input.startDate > input.endDate) {
    throw new CapacityEventDomainError('startDate must be on or before endDate')
  }

  if (!isCapacityEventType(input.type)) {
    throw new CapacityEventDomainError(`Invalid capacity event type: ${input.type}`)
  }

  if (!isCapacityExpectationStrategy(input.expectationStrategy)) {
    throw new CapacityEventDomainError(
      `Invalid expectation strategy: ${input.expectationStrategy}`
    )
  }
}

export function presentCapacityEventTypeLabel(type: CapacityEventType): string {
  switch (type) {
    case 'vacation':
      return 'Vacation Mode'
    case 'injury':
      return 'Injury'
    case 'travel':
      return 'Travel'
    case 'busy_period':
      return 'Busy Period'
    case 'custom':
    default:
      return 'Custom'
  }
}
