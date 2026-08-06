import type {
  PortfolioReplacementTrace,
  RelationshipValidationInput,
  RelationshipValidationIssue,
} from './types'

export function validatePortfolioReplacements(input: RelationshipValidationInput): {
  traces: PortfolioReplacementTrace[]
  issues: RelationshipValidationIssue[]
} {
  const issues: RelationshipValidationIssue[] = []
  const habitById = new Map(input.habits.map((habit) => [habit.id, habit]))
  const replacesRelationships = input.relationships.filter(
    (relationship) => relationship.relationshipType === 'replaces'
  )

  const targetCounts = new Map<string, string[]>()
  for (const relationship of replacesRelationships) {
    const bucket = targetCounts.get(relationship.targetHabitId) ?? []
    bucket.push(relationship.id)
    targetCounts.set(relationship.targetHabitId, bucket)
  }

  for (const [targetHabitId, relationshipIds] of targetCounts.entries()) {
    if (relationshipIds.length > 1) {
      issues.push({
        severity: 'warning',
        category: 'portfolio_replacement',
        code: 'duplicate_replacement_target',
        message: `Multiple habits claim to replace the same target habit ${targetHabitId}.`,
        relationshipIds,
        habitIds: [targetHabitId],
        module: 'src/lib/relationship-validation/validate-portfolio-replacements.ts',
        recommendedFix: 'Keep one replacement edge per replaced habit.',
      })
    }
  }

  const traces: PortfolioReplacementTrace[] = replacesRelationships.map((relationship) => {
    const source = habitById.get(relationship.sourceHabitId)
    const target = habitById.get(relationship.targetHabitId)

    if (!source || !target) {
      issues.push({
        severity: 'error',
        category: 'portfolio_replacement',
        code: 'orphan_replacement_reference',
        message: `Replacement relationship ${relationship.id} references a missing habit.`,
        relationshipIds: [relationship.id],
        habitIds: [relationship.sourceHabitId, relationship.targetHabitId],
        module: 'src/lib/relationship-validation/validate-portfolio-replacements.ts',
        recommendedFix: 'Delete the orphan replacement edge or restore the referenced habit.',
      })
    }

    if (source && source.is_active === false) {
      issues.push({
        severity: 'warning',
        category: 'portfolio_replacement',
        code: 'replacement_source_retired',
        message: `Replacement source habit "${source.name}" is retired.`,
        relationshipIds: [relationship.id],
        habitIds: [relationship.sourceHabitId],
        module: 'src/lib/relationship-validation/validate-portfolio-replacements.ts',
        recommendedFix: 'Retire or remove the replacement edge if the source habit is no longer active.',
      })
    }

    return {
      relationshipId: relationship.id,
      sourceHabitId: relationship.sourceHabitId,
      targetHabitId: relationship.targetHabitId,
      sourceHabitName: source?.name ?? relationship.sourceHabitId,
      targetHabitName: target?.name ?? relationship.targetHabitId,
      sourceActive: source?.is_active !== false,
      targetActive: target?.is_active !== false,
    }
  })

  return { traces, issues }
}
