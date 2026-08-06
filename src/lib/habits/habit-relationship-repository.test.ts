import { describe, expect, it } from 'vitest'

import { createInMemoryHabitRelationshipRepository } from './habit-relationship-repository'
import {
  HabitRelationshipValidationError,
  validateHabitRelationshipInput,
} from './habit-relationship-types'

describe('habit-relationship repository', () => {
  it('creates and lists relationships for a user', async () => {
    const repository = createInMemoryHabitRelationshipRepository(() => '2026-07-12T00:00:00.000Z')

    const created = await repository.create({
      userId: 'user-1',
      sourceHabitId: 'habit-a',
      targetHabitId: 'habit-b',
      relationshipType: 'equivalent',
    })

    expect(created.relationshipType).toBe('equivalent')

    const forHabit = await repository.listForHabit('habit-a', 'user-1')
    expect(forHabit).toHaveLength(1)

    const forUser = await repository.listForUser('user-1')
    expect(forUser).toHaveLength(1)
  })

  it('is idempotent for duplicate edges', async () => {
    const repository = createInMemoryHabitRelationshipRepository()

    const first = await repository.create({
      userId: 'user-1',
      sourceHabitId: 'habit-a',
      targetHabitId: 'habit-b',
      relationshipType: 'equivalent',
    })

    const second = await repository.create({
      userId: 'user-1',
      sourceHabitId: 'habit-a',
      targetHabitId: 'habit-b',
      relationshipType: 'equivalent',
    })

    expect(second.id).toBe(first.id)
    expect(await repository.listForUser('user-1')).toHaveLength(1)
  })

  it('rejects self relationships at validation layer', () => {
    expect(() =>
      validateHabitRelationshipInput({
        userId: 'user-1',
        sourceHabitId: 'habit-a',
        targetHabitId: 'habit-a',
        relationshipType: 'equivalent',
      })
    ).toThrow(HabitRelationshipValidationError)
  })

  it('deletes relationships scoped to the user', async () => {
    const repository = createInMemoryHabitRelationshipRepository()

    const created = await repository.create({
      userId: 'user-1',
      sourceHabitId: 'habit-a',
      targetHabitId: 'habit-b',
      relationshipType: 'replaces',
    })

    await repository.delete(created.id, 'user-1')
    expect(await repository.listForUser('user-1')).toHaveLength(0)
  })
})