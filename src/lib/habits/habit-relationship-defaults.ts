import { normalizeAlphaPortfolioName } from '@/lib/alpha/alpha-portfolio-config'

import type { CreateHabitRelationshipInput, HabitRelationshipType } from './habit-relationship-types'
import type { HabitRelationship } from './habit-relationship-types'
import type { HabitRelationshipRepository } from './habit-relationship-repository'

export type AlphaPortfolioRelationshipSpec = {
  sourceHabitName: string
  targetHabitName: string
  relationshipType: HabitRelationshipType
  /** When true, also create the reverse equivalent edge. */
  mutualEquivalent?: boolean
  /** When true, also create the reverse alternative fulfillment edge. */
  mutualAlternativeFulfillment?: boolean
}

export const ALPHA_PORTFOLIO_RELATIONSHIPS: readonly AlphaPortfolioRelationshipSpec[] = [
  {
    sourceHabitName: 'Reading / Audiobooks',
    targetHabitName: 'Podcasts',
    relationshipType: 'equivalent',
    mutualEquivalent: true,
  },
  {
    sourceHabitName: 'Reading / Audiobooks',
    targetHabitName: 'Podcasts',
    relationshipType: 'alternative_fulfillment',
    mutualAlternativeFulfillment: true,
  },
  {
    sourceHabitName: 'Rock Climbing',
    targetHabitName: 'Gym',
    relationshipType: 'replaces',
  },
] as const

/** Project flexibility is owned by Goal Completion Groups — not equivalent relationships. */
export const OBSOLETE_PROJECT_EQUIVALENT_HABIT_NAMES = [
  'HabitSync Development',
  'TraderForge',
  'KeyPass',
] as const

export function resolveAlphaPortfolioRelationshipSpecs(
  habitIdsByName: Record<string, string>,
  userId: string
): CreateHabitRelationshipInput[] {
  const inputs: CreateHabitRelationshipInput[] = []

  for (const spec of ALPHA_PORTFOLIO_RELATIONSHIPS) {
    const sourceHabitId = habitIdsByName[spec.sourceHabitName]
    const targetHabitId = habitIdsByName[spec.targetHabitName]

    if (!sourceHabitId || !targetHabitId) {
      continue
    }

    inputs.push({
      userId,
      sourceHabitId,
      targetHabitId,
      relationshipType: spec.relationshipType,
    })

    if (spec.relationshipType === 'equivalent' && spec.mutualEquivalent) {
      inputs.push({
        userId,
        sourceHabitId: targetHabitId,
        targetHabitId: sourceHabitId,
        relationshipType: 'equivalent',
      })
    }

    if (spec.relationshipType === 'alternative_fulfillment' && spec.mutualAlternativeFulfillment) {
      inputs.push({
        userId,
        sourceHabitId: targetHabitId,
        targetHabitId: sourceHabitId,
        relationshipType: 'alternative_fulfillment',
      })
    }
  }

  return inputs
}

export function findAlphaPortfolioRelationshipSpec(
  sourceName: string,
  targetName: string,
  relationshipType: HabitRelationshipType
): AlphaPortfolioRelationshipSpec | null {
  const normalizedSource = normalizeAlphaPortfolioName(sourceName)
  const normalizedTarget = normalizeAlphaPortfolioName(targetName)

  for (const spec of ALPHA_PORTFOLIO_RELATIONSHIPS) {
    if (
      spec.relationshipType === relationshipType &&
      normalizeAlphaPortfolioName(spec.sourceHabitName) === normalizedSource &&
      normalizeAlphaPortfolioName(spec.targetHabitName) === normalizedTarget
    ) {
      return spec
    }
  }

  return null
}

function isObsoleteProjectEquivalentRelationship(
  relationship: HabitRelationship,
  habitNameById: Map<string, string>
): boolean {
  if (relationship.relationshipType !== 'equivalent') {
    return false
  }

  const sourceName = habitNameById.get(relationship.sourceHabitId)
  const targetName = habitNameById.get(relationship.targetHabitId)
  if (!sourceName || !targetName) {
    return false
  }

  const projectNames = new Set(
    OBSOLETE_PROJECT_EQUIVALENT_HABIT_NAMES.map((name) => normalizeAlphaPortfolioName(name))
  )

  return (
    projectNames.has(normalizeAlphaPortfolioName(sourceName)) &&
    projectNames.has(normalizeAlphaPortfolioName(targetName))
  )
}

/**
 * Removes legacy equivalent edges between project habits.
 * Project Work flexibility is owned exclusively by Goal Completion Groups.
 */
export async function removeObsoleteProjectEquivalentRelationships(input: {
  repository: HabitRelationshipRepository
  userId: string
  habitNameById: Record<string, string>
}): Promise<number> {
  const nameById = new Map(Object.entries(input.habitNameById))
  const relationships = await input.repository.listForUser(input.userId)
  let removed = 0

  for (const relationship of relationships) {
    if (!isObsoleteProjectEquivalentRelationship(relationship, nameById)) {
      continue
    }

    await input.repository.delete(relationship.id, input.userId)
    removed += 1
  }

  return removed
}
