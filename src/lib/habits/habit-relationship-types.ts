/**
 * User-owned habit relationship metadata — descriptive only in Alpha.
 *
 * Future consumers (not implemented here):
 * - Goal Health refinement
 * - Expectation Engine (equivalent completion substitution)
 * - Investment Strategy & Capacity Planning
 * - Coaching recommendations
 * - Notifications
 */

export type HabitRelationshipType = 'equivalent' | 'replaces' | 'alternative_fulfillment'

export type HabitRelationship = {
  id: string
  userId: string
  sourceHabitId: string
  targetHabitId: string
  relationshipType: HabitRelationshipType
  createdAt: string
}

export type CreateHabitRelationshipInput = {
  userId: string
  sourceHabitId: string
  targetHabitId: string
  relationshipType: HabitRelationshipType
}

export class HabitRelationshipDomainError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'HabitRelationshipDomainError'
  }
}

export class HabitRelationshipNotFoundError extends HabitRelationshipDomainError {
  readonly relationshipId: string

  constructor(relationshipId: string) {
    super(`Habit relationship not found: ${relationshipId}`)
    this.name = 'HabitRelationshipNotFoundError'
    this.relationshipId = relationshipId
  }
}

export class HabitRelationshipValidationError extends HabitRelationshipDomainError {
  constructor(message: string) {
    super(message)
    this.name = 'HabitRelationshipValidationError'
  }
}

export function isHabitRelationshipType(value: unknown): value is HabitRelationshipType {
  return value === 'equivalent' || value === 'replaces' || value === 'alternative_fulfillment'
}

export function validateHabitRelationshipInput(
  input: CreateHabitRelationshipInput
): void {
  if (input.sourceHabitId === input.targetHabitId) {
    throw new HabitRelationshipValidationError('A habit cannot relate to itself.')
  }

  if (!isHabitRelationshipType(input.relationshipType)) {
    throw new HabitRelationshipValidationError('Unsupported relationship type.')
  }
}
