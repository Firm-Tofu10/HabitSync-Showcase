import { describe, expect, it } from 'vitest'

import { createInMemoryHabitRelationshipRepository } from './habit-relationship-repository'
import {
  ALPHA_PORTFOLIO_RELATIONSHIPS,
  OBSOLETE_PROJECT_EQUIVALENT_HABIT_NAMES,
  removeObsoleteProjectEquivalentRelationships,
  resolveAlphaPortfolioRelationshipSpecs,
} from './habit-relationship-defaults'
import {
  buildDashboardRelationshipBadgeMap,
  describeHabitRelationship,
  resolveDashboardRelationshipBadges,
} from './habit-relationship-presentation'
import type { HabitRelationship } from './habit-relationship-types'

describe('habit-relationship-presentation', () => {
  const habits = [
    { id: 'reading', name: 'Reading / Audiobooks' },
    { id: 'podcasts', name: 'Podcasts' },
    { id: 'gym', name: 'Gym' },
    { id: 'climbing', name: 'Rock Climbing' },
  ]

  const habitNameById = new Map(habits.map((habit) => [habit.id, habit.name]))

  it('renders equivalent badges from either direction', () => {
    const relationships: HabitRelationship[] = [
      {
        id: 'rel-1',
        userId: 'user-1',
        sourceHabitId: 'reading',
        targetHabitId: 'podcasts',
        relationshipType: 'equivalent',
        createdAt: '2026-07-12T00:00:00.000Z',
      },
    ]

    expect(resolveDashboardRelationshipBadges('reading', relationships, habitNameById)).toEqual([
      { kind: 'equivalent', label: 'Equivalent · Podcasts' },
    ])
    expect(resolveDashboardRelationshipBadges('podcasts', relationships, habitNameById)).toEqual([
      { kind: 'equivalent', label: 'Equivalent · Reading / Audiobooks' },
    ])
  })

  it('renders replacement badges', () => {
    const relationships: HabitRelationship[] = [
      {
        id: 'rel-2',
        userId: 'user-1',
        sourceHabitId: 'climbing',
        targetHabitId: 'gym',
        relationshipType: 'replaces',
        createdAt: '2026-07-12T00:00:00.000Z',
      },
    ]

    expect(resolveDashboardRelationshipBadges('climbing', relationships, habitNameById)).toEqual([
      { kind: 'portfolio_replacement', label: 'Portfolio Replacement' },
    ])
    expect(resolveDashboardRelationshipBadges('gym', relationships, habitNameById)).toEqual([
      { kind: 'replaced_by', label: 'Replaced by Rock Climbing' },
    ])
  })

  it('builds a badge map for dashboard cards', () => {
    const relationships: HabitRelationship[] = [
      {
        id: 'rel-1',
        userId: 'user-1',
        sourceHabitId: 'reading',
        targetHabitId: 'podcasts',
        relationshipType: 'equivalent',
        createdAt: '2026-07-12T00:00:00.000Z',
      },
    ]

    const map = buildDashboardRelationshipBadgeMap(relationships, habits)
    expect(map.get('reading')).toEqual([{ kind: 'equivalent', label: 'Equivalent · Podcasts' }])
    expect(map.get('podcasts')).toEqual([
      { kind: 'equivalent', label: 'Equivalent · Reading / Audiobooks' },
    ])
  })

  it('describes relationships from the current habit perspective', () => {
    const relationship: HabitRelationship = {
      id: 'rel-2',
      userId: 'user-1',
      sourceHabitId: 'climbing',
      targetHabitId: 'gym',
      relationshipType: 'replaces',
      createdAt: '2026-07-12T00:00:00.000Z',
    }

    expect(describeHabitRelationship(relationship, habitNameById, 'climbing')).toBe(
      'Replaces Gym'
    )
  })
})

describe('habit-relationship-defaults', () => {
  it('resolves alpha portfolio default relationship inputs', () => {
    const inputs = resolveAlphaPortfolioRelationshipSpecs(
      {
        'Reading / Audiobooks': 'reading-id',
        Podcasts: 'podcasts-id',
        Gym: 'gym-id',
        'Rock Climbing': 'climbing-id',
      },
      'user-1'
    )

    expect(inputs).toEqual([
      {
        userId: 'user-1',
        sourceHabitId: 'reading-id',
        targetHabitId: 'podcasts-id',
        relationshipType: 'equivalent',
      },
      {
        userId: 'user-1',
        sourceHabitId: 'podcasts-id',
        targetHabitId: 'reading-id',
        relationshipType: 'equivalent',
      },
      {
        userId: 'user-1',
        sourceHabitId: 'reading-id',
        targetHabitId: 'podcasts-id',
        relationshipType: 'alternative_fulfillment',
      },
      {
        userId: 'user-1',
        sourceHabitId: 'podcasts-id',
        targetHabitId: 'reading-id',
        relationshipType: 'alternative_fulfillment',
      },
      {
        userId: 'user-1',
        sourceHabitId: 'climbing-id',
        targetHabitId: 'gym-id',
        relationshipType: 'replaces',
      },
    ])
  })

  it('does not seed equivalent relationships for project work habits', () => {
    const projectNames = new Set(OBSOLETE_PROJECT_EQUIVALENT_HABIT_NAMES)

    for (const spec of ALPHA_PORTFOLIO_RELATIONSHIPS) {
      expect(projectNames.has(spec.sourceHabitName)).toBe(false)
      expect(projectNames.has(spec.targetHabitName)).toBe(false)
    }
  })

  it('removes obsolete equivalent edges between project habits', async () => {
    const repository = createInMemoryHabitRelationshipRepository()
    const userId = 'user-1'
    const habitNameById = {
      'habitsync-id': 'HabitSync Development',
      'trader-id': 'TraderForge',
      'keypass-id': 'KeyPass',
      'reading-id': 'Reading / Audiobooks',
      'podcasts-id': 'Podcasts',
    }

    await repository.create({
      userId,
      sourceHabitId: 'habitsync-id',
      targetHabitId: 'trader-id',
      relationshipType: 'equivalent',
    })
    await repository.create({
      userId,
      sourceHabitId: 'reading-id',
      targetHabitId: 'podcasts-id',
      relationshipType: 'equivalent',
    })

    const removed = await removeObsoleteProjectEquivalentRelationships({
      repository,
      userId,
      habitNameById,
    })

    expect(removed).toBe(1)
    expect((await repository.listForUser(userId)).map((relationship) => relationship.relationshipType)).toEqual([
      'equivalent',
    ])
  })
})
