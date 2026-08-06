import type { HabitRelationship } from '@/lib/habits/habit-relationship-types'

import type { HabitRow, RelationshipGraphSummary, RelationshipValidationIssue } from './types'

function canonicalEquivalentPair(leftHabitId: string, rightHabitId: string): [string, string] {
  return leftHabitId < rightHabitId ? [leftHabitId, rightHabitId] : [rightHabitId, leftHabitId]
}

function buildEquivalenceClusters(relationships: readonly HabitRelationship[]): Map<string, string> {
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

function listClusterMembers(
  clusterId: string,
  clusterByHabit: Map<string, string>
): string[] {
  const members = new Set<string>()
  for (const [habitId, root] of clusterByHabit.entries()) {
    if (root === clusterId) {
      members.add(habitId)
    }
  }
  return [...members].sort()
}

function detectReplacesCycles(
  relationships: readonly HabitRelationship[]
): RelationshipValidationIssue[] {
  const edges = relationships.filter((relationship) => relationship.relationshipType === 'replaces')
  const adjacency = new Map<string, string[]>()

  for (const edge of edges) {
    const bucket = adjacency.get(edge.sourceHabitId) ?? []
    bucket.push(edge.targetHabitId)
    adjacency.set(edge.sourceHabitId, bucket)
  }

  const issues: RelationshipValidationIssue[] = []
  const visiting = new Set<string>()
  const visited = new Set<string>()

  function dfs(node: string, path: string[]): void {
    if (visiting.has(node)) {
      issues.push({
        severity: 'error',
        category: 'graph',
        code: 'replaces_cycle',
        message: `Portfolio replacement cycle detected: ${[...path, node].join(' → ')}.`,
        habitIds: [...path, node],
        module: 'src/lib/relationship-validation/graph.ts',
        recommendedFix: 'Remove or rewire replacement edges so the graph stays acyclic.',
      })
      return
    }
    if (visited.has(node)) {
      return
    }

    visiting.add(node)
    for (const next of adjacency.get(node) ?? []) {
      dfs(next, [...path, node])
    }
    visiting.delete(node)
    visited.add(node)
  }

  for (const node of adjacency.keys()) {
    dfs(node, [])
  }

  return issues
}

export function buildRelationshipGraphSummary(input: {
  habits: readonly HabitRow[]
  relationships: readonly HabitRelationship[]
}): {
  summary: RelationshipGraphSummary
  issues: RelationshipValidationIssue[]
} {
  const habitIds = new Set(input.habits.map((habit) => habit.id))
  const habitActiveById = new Map(input.habits.map((habit) => [habit.id, habit.is_active !== false]))
  const issues: RelationshipValidationIssue[] = []

  const equivalentRelationships = input.relationships.filter(
    (relationship) => relationship.relationshipType === 'equivalent'
  )
  const replacesRelationships = input.relationships.filter(
    (relationship) => relationship.relationshipType === 'replaces'
  )

  const normalizedEquivalentEdges = new Map<
    string,
    { leftHabitId: string; rightHabitId: string; relationshipIds: string[] }
  >()

  const directedEquivalentEdges = new Map<
    string,
    { sourceHabitId: string; targetHabitId: string; relationshipIds: string[] }
  >()

  for (const relationship of equivalentRelationships) {
    const directedKey = `${relationship.sourceHabitId}::${relationship.targetHabitId}`
    const existingDirected = directedEquivalentEdges.get(directedKey)
    if (existingDirected) {
      existingDirected.relationshipIds.push(relationship.id)
    } else {
      directedEquivalentEdges.set(directedKey, {
        sourceHabitId: relationship.sourceHabitId,
        targetHabitId: relationship.targetHabitId,
        relationshipIds: [relationship.id],
      })
    }

    const [leftHabitId, rightHabitId] = canonicalEquivalentPair(
      relationship.sourceHabitId,
      relationship.targetHabitId
    )
    const key = `${leftHabitId}::${rightHabitId}`
    const existing = normalizedEquivalentEdges.get(key)
    if (existing) {
      existing.relationshipIds.push(relationship.id)
    } else {
      normalizedEquivalentEdges.set(key, {
        leftHabitId,
        rightHabitId,
        relationshipIds: [relationship.id],
      })
    }
  }

  const duplicateEdges: RelationshipValidationIssue[] = []
  for (const edge of directedEquivalentEdges.values()) {
    if (edge.relationshipIds.length > 1) {
      duplicateEdges.push({
        severity: 'warning',
        category: 'graph',
        code: 'duplicate_equivalent_edge',
        message: `Duplicate equivalent edges from ${edge.sourceHabitId} to ${edge.targetHabitId}.`,
        relationshipIds: edge.relationshipIds,
        habitIds: [edge.sourceHabitId, edge.targetHabitId],
        module: 'src/lib/relationship-validation/graph.ts',
        recommendedFix: 'Keep one equivalent edge per direction and delete duplicate rows.',
      })
    }
  }
  issues.push(...duplicateEdges)

  const orphanReferences: RelationshipValidationIssue[] = []
  for (const relationship of input.relationships) {
    const missing: string[] = []
    if (!habitIds.has(relationship.sourceHabitId)) {
      missing.push(relationship.sourceHabitId)
    }
    if (!habitIds.has(relationship.targetHabitId)) {
      missing.push(relationship.targetHabitId)
    }

    if (missing.length > 0) {
      orphanReferences.push({
        severity: 'error',
        category: 'graph',
        code: 'orphan_relationship_reference',
        message: `Relationship ${relationship.id} references missing habit id(s).`,
        relationshipIds: [relationship.id],
        habitIds: missing,
        module: 'src/lib/relationship-validation/graph.ts',
        recommendedFix: 'Delete the orphan edge or restore the referenced habit.',
      })
    }

    const sourceActive = habitActiveById.get(relationship.sourceHabitId)
    const targetActive = habitActiveById.get(relationship.targetHabitId)
    if (sourceActive === false || targetActive === false) {
      issues.push({
        severity: 'warning',
        category: 'graph',
        code: 'retired_habit_relationship',
        message: `Relationship ${relationship.id} references a retired habit.`,
        relationshipIds: [relationship.id],
        habitIds: [relationship.sourceHabitId, relationship.targetHabitId],
        module: 'src/lib/relationship-validation/graph.ts',
        recommendedFix: 'Remove the relationship or reactivate the retired habit if still intentional.',
      })
    }
  }
  issues.push(...orphanReferences)

  const asymmetricEquivalents: RelationshipValidationIssue[] = []
  for (const edge of normalizedEquivalentEdges.values()) {
    const forward = equivalentRelationships.some(
      (relationship) =>
        relationship.sourceHabitId === edge.leftHabitId &&
        relationship.targetHabitId === edge.rightHabitId
    )
    const reverse = equivalentRelationships.some(
      (relationship) =>
        relationship.sourceHabitId === edge.rightHabitId &&
        relationship.targetHabitId === edge.leftHabitId
    )

    if (forward !== reverse) {
      asymmetricEquivalents.push({
        severity: 'warning',
        category: 'graph',
        code: 'missing_reverse_equivalent',
        message: `Equivalent edge between ${edge.leftHabitId} and ${edge.rightHabitId} is missing its reverse direction.`,
        relationshipIds: edge.relationshipIds,
        habitIds: [edge.leftHabitId, edge.rightHabitId],
        module: 'src/lib/relationship-validation/graph.ts',
        recommendedFix: 'Add the reverse equivalent edge or delete the unidirectional edge.',
      })
    }
  }
  issues.push(...asymmetricEquivalents)

  const clusterByHabit = buildEquivalenceClusters(input.relationships)
  const clusterIds = new Set(clusterByHabit.values())
  const equivalentClusters = [...clusterIds]
    .filter((clusterId) => listClusterMembers(clusterId, clusterByHabit).length > 1)
    .map((clusterId) => ({
      clusterId,
      memberHabitIds: listClusterMembers(clusterId, clusterByHabit),
    }))

  const clusterSplits: RelationshipValidationIssue[] = []
  for (const relationship of equivalentRelationships) {
    const sourceRoot = clusterByHabit.get(relationship.sourceHabitId) ?? relationship.sourceHabitId
    const targetRoot = clusterByHabit.get(relationship.targetHabitId) ?? relationship.targetHabitId
    if (sourceRoot !== targetRoot) {
      clusterSplits.push({
        severity: 'error',
        category: 'graph',
        code: 'cluster_split',
        message: `Equivalent edge ${relationship.id} failed to merge into a single cluster.`,
        relationshipIds: [relationship.id],
        habitIds: [relationship.sourceHabitId, relationship.targetHabitId],
        module: 'src/lib/relationship-validation/graph.ts',
        recommendedFix: 'Inspect equivalent edges and ensure all connected habits share one cluster root.',
      })
    }
  }
  issues.push(...clusterSplits)

  const replacesCycles = detectReplacesCycles(input.relationships)
  issues.push(...replacesCycles)

  return {
    summary: {
      relationshipCount: input.relationships.length,
      equivalentEdgeCount: equivalentRelationships.length,
      replacesEdgeCount: replacesRelationships.length,
      normalizedEquivalentEdges: [...normalizedEquivalentEdges.values()],
      equivalentClusters,
      duplicateEdges,
      orphanReferences,
      asymmetricEquivalents,
      replacesCycles,
      clusterSplits,
    },
    issues,
  }
}

export function listEquivalentClusters(
  relationships: readonly HabitRelationship[]
): Array<{ clusterId: string; memberHabitIds: string[]; relationshipIds: string[] }> {
  const clusterByHabit = buildEquivalenceClusters(relationships)
  const clusterIds = new Set(clusterByHabit.values())
  const equivalentRelationships = relationships.filter(
    (relationship) => relationship.relationshipType === 'equivalent'
  )

  return [...clusterIds]
    .map((clusterId) => {
      const memberHabitIds = listClusterMembers(clusterId, clusterByHabit)
      const relationshipIds = equivalentRelationships
        .filter((relationship) => {
          const sourceRoot = clusterByHabit.get(relationship.sourceHabitId)
          const targetRoot = clusterByHabit.get(relationship.targetHabitId)
          return sourceRoot === clusterId && targetRoot === clusterId
        })
        .map((relationship) => relationship.id)

      return { clusterId, memberHabitIds, relationshipIds }
    })
    .filter((cluster) => cluster.memberHabitIds.length > 1)
}
