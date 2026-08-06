import type {
  CreateHabitRelationshipInput,
  HabitRelationship,
} from './habit-relationship-types'

export type HabitRelationshipRepository = {
  listForUser(userId: string): Promise<HabitRelationship[]>
  listForHabit(habitId: string, userId: string): Promise<HabitRelationship[]>
  create(input: CreateHabitRelationshipInput): Promise<HabitRelationship>
  delete(relationshipId: string, userId: string): Promise<void>
  findByEdge(
    userId: string,
    sourceHabitId: string,
    targetHabitId: string,
    relationshipType: HabitRelationship['relationshipType']
  ): Promise<HabitRelationship | null>
}

export type HabitRelationshipRepositoryClock = () => string

export function createInMemoryHabitRelationshipRepository(
  clock: HabitRelationshipRepositoryClock = () => new Date().toISOString()
): HabitRelationshipRepository {
  const relationships = new Map<string, HabitRelationship>()

  const edgeKey = (
    sourceHabitId: string,
    targetHabitId: string,
    relationshipType: HabitRelationship['relationshipType']
  ) => `${sourceHabitId}:${targetHabitId}:${relationshipType}`

  return {
    async listForUser(userId) {
      return [...relationships.values()]
        .filter((relationship) => relationship.userId === userId)
        .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
    },

    async listForHabit(habitId, userId) {
      return [...relationships.values()]
        .filter(
          (relationship) =>
            relationship.userId === userId &&
            (relationship.sourceHabitId === habitId || relationship.targetHabitId === habitId)
        )
        .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
    },

    async findByEdge(userId, sourceHabitId, targetHabitId, relationshipType) {
      for (const relationship of relationships.values()) {
        if (
          relationship.userId === userId &&
          relationship.sourceHabitId === sourceHabitId &&
          relationship.targetHabitId === targetHabitId &&
          relationship.relationshipType === relationshipType
        ) {
          return relationship
        }
      }
      return null
    },

    async create(input) {
      const existing = await this.findByEdge(
        input.userId,
        input.sourceHabitId,
        input.targetHabitId,
        input.relationshipType
      )
      if (existing) {
        return existing
      }

      if (input.relationshipType === 'replaces') {
        for (const relationship of relationships.values()) {
          if (
            relationship.userId === input.userId &&
            relationship.sourceHabitId === input.sourceHabitId &&
            relationship.relationshipType === 'replaces'
          ) {
            throw new Error('This habit already replaces another portfolio habit.')
          }
        }
      }

      const relationship: HabitRelationship = {
        id: crypto.randomUUID(),
        userId: input.userId,
        sourceHabitId: input.sourceHabitId,
        targetHabitId: input.targetHabitId,
        relationshipType: input.relationshipType,
        createdAt: clock(),
      }

      relationships.set(relationship.id, relationship)
      return relationship
    },

    async delete(relationshipId, userId) {
      const relationship = relationships.get(relationshipId)
      if (!relationship || relationship.userId !== userId) {
        throw new Error(`Habit relationship not found: ${relationshipId}`)
      }
      relationships.delete(relationshipId)
    },
  }
}
