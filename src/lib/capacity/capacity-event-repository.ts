import type {
  CapacityEvent,
  CreateCapacityEventInput,
  UpdateCapacityEventInput,
} from './capacity-event-types'

export type CapacityEventRepository = {
  listForUser(userId: string): Promise<CapacityEvent[]>
  findById(id: string, userId: string): Promise<CapacityEvent | null>
  create(input: CreateCapacityEventInput): Promise<CapacityEvent>
  update(id: string, userId: string, input: UpdateCapacityEventInput): Promise<CapacityEvent>
  delete(id: string, userId: string): Promise<void>
}

export type CapacityEventRepositoryClock = () => string

export function createInMemoryCapacityEventRepository(
  clock: CapacityEventRepositoryClock = () => new Date().toISOString()
): CapacityEventRepository {
  const events = new Map<string, CapacityEvent>()

  return {
    async listForUser(userId) {
      return [...events.values()]
        .filter((event) => event.userId === userId)
        .sort((left, right) => left.startDate.localeCompare(right.startDate))
    },

    async findById(id, userId) {
      const event = events.get(id)
      if (!event || event.userId !== userId) {
        return null
      }
      return event
    },

    async create(input) {
      const event: CapacityEvent = {
        id: crypto.randomUUID(),
        userId: input.userId,
        type: input.type,
        title: input.title.trim(),
        startDate: input.startDate,
        endDate: input.endDate,
        status: 'scheduled',
        notes: input.notes,
        expectationStrategy: input.expectationStrategy,
        affectedHabitIds: input.affectedHabitIds ?? [],
        affectedGoalIds: input.affectedGoalIds ?? [],
        activeHabitIds: input.activeHabitIds ?? [],
        optionalHabitIds: input.optionalHabitIds ?? [],
        createdAt: clock(),
      }

      events.set(event.id, event)
      return event
    },

    async update(id, userId, input) {
      const existing = await this.findById(id, userId)
      if (!existing) {
        throw new Error(`Capacity event not found: ${id}`)
      }

      const updated: CapacityEvent = {
        ...existing,
        type: input.type ?? existing.type,
        title: input.title?.trim() ?? existing.title,
        startDate: input.startDate ?? existing.startDate,
        endDate: input.endDate ?? existing.endDate,
        status: input.status ?? existing.status,
        notes: input.notes === undefined ? existing.notes : input.notes,
        expectationStrategy: input.expectationStrategy ?? existing.expectationStrategy,
        affectedHabitIds: input.affectedHabitIds ?? existing.affectedHabitIds,
        affectedGoalIds: input.affectedGoalIds ?? existing.affectedGoalIds,
        activeHabitIds: input.activeHabitIds ?? existing.activeHabitIds,
        optionalHabitIds: input.optionalHabitIds ?? existing.optionalHabitIds,
        completedAt:
          input.completedAt === undefined
            ? existing.completedAt
            : input.completedAt ?? undefined,
      }

      events.set(id, updated)
      return updated
    },

    async delete(id, userId) {
      const existing = await this.findById(id, userId)
      if (!existing) {
        throw new Error(`Capacity event not found: ${id}`)
      }
      events.delete(id)
    },
  }
}
