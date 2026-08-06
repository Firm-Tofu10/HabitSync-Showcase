import type { HabitRelationship } from '@/lib/habits/habit-relationship-types'

/** Union-find cluster roots for equivalent relationships — presentation only. */
export function buildEquivalentHabitClusters(
  relationships: readonly HabitRelationship[]
): Map<string, string> {
  const parent = new Map<string, string>()

  function find(habitId: string): string {
    const existing = parent.get(habitId)
    if (!existing || existing === habitId) {
      parent.set(habitId, habitId)
      return habitId
    }
    const root = find(existing)
    parent.set(habitId, root)
    return root
  }

  function union(leftId: string, rightId: string): void {
    const leftRoot = find(leftId)
    const rightRoot = find(rightId)
    if (leftRoot !== rightRoot) {
      parent.set(rightRoot, leftRoot)
    }
  }

  for (const relationship of relationships) {
    if (relationship.relationshipType !== 'equivalent') {
      continue
    }
    union(relationship.sourceHabitId, relationship.targetHabitId)
  }

  const clusterByHabit = new Map<string, string>()
  for (const habitId of parent.keys()) {
    clusterByHabit.set(habitId, find(habitId))
  }

  return clusterByHabit
}

/**
 * Equivalent habit ids for a habit (includes the habit itself).
 * Non-equivalent relationships are ignored.
 */
export function listEquivalentHabitIds(
  habitId: string,
  relationships: readonly HabitRelationship[]
): string[] {
  const clusterByHabit = buildEquivalentHabitClusters(relationships)
  const root = clusterByHabit.get(habitId) ?? habitId
  const members = new Set<string>([habitId])

  for (const [memberId, clusterRoot] of clusterByHabit.entries()) {
    if (clusterRoot === root) {
      members.add(memberId)
    }
  }

  return [...members].sort((left, right) => left.localeCompare(right))
}

export function hasEquivalentHabitRelationships(
  habitId: string,
  relationships: readonly HabitRelationship[]
): boolean {
  return listEquivalentHabitIds(habitId, relationships).length > 1
}
