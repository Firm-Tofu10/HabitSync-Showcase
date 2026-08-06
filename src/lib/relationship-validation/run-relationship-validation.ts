import { buildRelationshipGraphSummary } from './graph'
import { buildValidationSummary, resolveOverallStatus } from './report'
import type { RelationshipValidationInput, RelationshipValidationReport } from './types'
import { validateAlternativeFulfillmentClusters } from './validate-alternative-fulfillment'
import { validateCompletionGroups } from './validate-completion-groups'
import { validateEquivalentClusters } from './validate-equivalent'
import { validatePortfolioReplacements } from './validate-portfolio-replacements'

export function runRelationshipValidation(input: RelationshipValidationInput): RelationshipValidationReport {
  const validatedAt = new Date().toISOString()

  const graphResult = buildRelationshipGraphSummary({
    habits: input.habits,
    relationships: input.relationships,
  })

  const equivalentResult = validateEquivalentClusters(input)
  const alternativeFulfillmentResult = validateAlternativeFulfillmentClusters(input)
  const completionGroupResult = validateCompletionGroups(input)
  const replacementResult = validatePortfolioReplacements(input)

  const issues = [
    ...graphResult.issues,
    ...equivalentResult.issues,
    ...alternativeFulfillmentResult.issues,
    ...completionGroupResult.issues,
    ...replacementResult.issues,
  ]

  const overallStatus = resolveOverallStatus(issues)

  return {
    userId: input.userId,
    referenceDate: input.referenceDate,
    timezone: input.timezone,
    validatedAt,
    overallStatus,
    issues,
    graph: graphResult.summary,
    equivalentClusters: equivalentResult.traces,
    alternativeFulfillmentClusters: alternativeFulfillmentResult.traces,
    completionGroups: completionGroupResult.traces,
    portfolioReplacements: replacementResult.traces,
    summary: buildValidationSummary({
      overallStatus,
      issueCount: issues.length,
      equivalentClusterCount: equivalentResult.traces.length,
      alternativeFulfillmentClusterCount: alternativeFulfillmentResult.traces.length,
      completionGroupCount: completionGroupResult.traces.length,
      replacementCount: replacementResult.traces.length,
    }),
  }
}
