import type {
  AlternativeFulfillmentClusterTrace,
  EquivalentClusterTrace,
  RelationshipValidationIssue,
  RelationshipValidationReport,
  RelationshipValidationStatus,
} from './types'

export function resolveOverallStatus(
  issues: readonly RelationshipValidationIssue[]
): RelationshipValidationStatus {
  if (issues.some((issue) => issue.severity === 'error')) {
    return 'FAIL'
  }
  if (issues.some((issue) => issue.severity === 'warning')) {
    return 'WARNING'
  }
  return 'PASS'
}

export function buildValidationSummary(input: {
  overallStatus: RelationshipValidationStatus
  issueCount: number
  equivalentClusterCount: number
  alternativeFulfillmentClusterCount: number
  completionGroupCount: number
  replacementCount: number
}): string {
  const parts = [
    `Overall status: ${input.overallStatus}`,
    `${input.issueCount} issue(s)`,
    `${input.equivalentClusterCount} equivalent cluster(s)`,
    `${input.alternativeFulfillmentClusterCount} alternative fulfillment cluster(s)`,
    `${input.completionGroupCount} completion group(s)`,
    `${input.replacementCount} portfolio replacement(s)`,
  ]
  return parts.join(' · ')
}

function formatDirectionality(directionality: EquivalentClusterTrace['directionality']): string {
  switch (directionality) {
    case 'bidirectional':
      return 'Bidirectional'
    case 'unidirectional':
      return 'Unidirectional'
    case 'none':
      return 'None'
  }
}

function formatDashboardSection(section: EquivalentClusterTrace['members'][number]['dashboardSection']): string {
  switch (section) {
    case 'remaining':
      return 'Remaining Focus'
    case 'completed_today':
      return 'Completed Today'
    case 'needs_planning':
      return 'Needs Planning'
    default:
      return 'Not rendered'
  }
}

function formatEquivalentClusterTrace(trace: EquivalentClusterTrace): string {
  const lines: string[] = []
  lines.push('--------------------------------------------------')
  lines.push('')
  lines.push('Equivalent Cluster')
  lines.push('')
  lines.push('Members')
  for (const name of trace.memberHabitNames) {
    lines.push(name)
  }
  lines.push('')
  lines.push('Relationship')
  lines.push(formatDirectionality(trace.directionality))
  lines.push('')
  lines.push('Duplicate edges')
  if (trace.duplicateEdgePairs.length === 0) {
    lines.push('None')
  } else {
    for (const pair of trace.duplicateEdgePairs) {
      lines.push(`${pair.sourceHabitId} ↔ ${pair.targetHabitId}: ${pair.relationshipIds.join(', ')}`)
    }
  }
  lines.push('')
  lines.push('Weekly logs')
  for (const member of trace.members) {
    lines.push(`${member.habitName}: ${member.weeklyLogCount}`)
  }
  lines.push(`Combined: ${trace.combinedWeeklyLogs}`)
  lines.push('')
  lines.push('Expectation')
  for (const member of trace.members) {
    lines.push(member.habitName)
    lines.push(`  progress: ${member.progressCount ?? 'n/a'} / ${member.targetCount ?? 'n/a'}`)
    lines.push(`  state: ${member.evaluationState ?? 'n/a'}`)
    lines.push(`  satisfied: ${member.expectationSatisfied}`)
  }
  lines.push('')
  lines.push('Equivalent aggregation')
  lines.push(`  combined progress: ${trace.equivalentAggregation.combinedProgress}`)
  lines.push(`  combined target: ${trace.equivalentAggregation.combinedTarget ?? 'n/a'}`)
  lines.push(`  any member satisfied: ${trace.equivalentAggregation.anyMemberSatisfied}`)
  lines.push(`  cluster satisfied via focus: ${trace.equivalentAggregation.clusterSatisfiedViaFocus}`)
  lines.push('')
  lines.push('Focus')
  for (const member of trace.members) {
    lines.push(`${member.habitName}`)
    lines.push(`  remaining: ${member.focusRemaining}`)
    lines.push(`  completed: ${member.focusCompletedToday}`)
    lines.push(`  planning: ${member.focusNeedsPlanning}`)
  }
  lines.push('')
  lines.push('Dashboard')
  for (const member of trace.members) {
    lines.push(`${member.habitName}: ${formatDashboardSection(member.dashboardSection)}`)
  }
  lines.push('')
  lines.push('First divergence')
  if (!trace.firstDivergence) {
    lines.push('None')
  } else {
    lines.push(`  habit: ${trace.firstDivergence.habitName}`)
    lines.push(`  field: ${trace.firstDivergence.field}`)
    lines.push(`  module: ${trace.firstDivergence.module}`)
    lines.push(`  function: ${trace.firstDivergence.function}`)
    lines.push(`  reason: ${trace.firstDivergence.reason}`)
  }
  lines.push('--------------------------------------------------')
  return lines.join('\n')
}

function formatAlternativeFulfillmentClusterTrace(trace: AlternativeFulfillmentClusterTrace): string {
  const lines: string[] = []
  lines.push('--------------------------------------------------')
  lines.push('')
  lines.push('Alternative Fulfillment Cluster')
  lines.push('')
  lines.push(trace.clusterLabel)
  lines.push(`Progress: ${trace.clusterProgress} / ${trace.targetProgress ?? 'n/a'} (${trace.aggregationType})`)
  lines.push(`Satisfied: ${trace.satisfied}`)
  lines.push('')
  lines.push('Members')
  for (const member of trace.members) {
    lines.push(
      `- ${member.habitName}: individual ${member.individualProgress}, cluster ${member.clusterProgress ?? 'n/a'}, satisfied ${member.expectationSatisfied}, representative ${member.isRepresentative}`
    )
  }
  lines.push('--------------------------------------------------')
  return lines.join('\n')
}

function formatIssue(issue: RelationshipValidationIssue, index: number): string {
  const lines = [
    `${index + 1}. [${issue.severity.toUpperCase()}] ${issue.code}`,
    `   ${issue.message}`,
    `   module: ${issue.module}`,
    `   fix: ${issue.recommendedFix}`,
  ]

  if (issue.relationshipIds?.length) {
    lines.push(`   relationship ids: ${issue.relationshipIds.join(', ')}`)
  }
  if (issue.habitIds?.length) {
    lines.push(`   habit ids: ${issue.habitIds.join(', ')}`)
  }
  if (issue.goalIds?.length) {
    lines.push(`   goal ids: ${issue.goalIds.join(', ')}`)
  }

  return lines.join('\n')
}

export function formatRelationshipValidationReport(report: RelationshipValidationReport): string {
  const lines: string[] = [
    'Relationship Validation Engine',
    `User: ${report.userId}`,
    `Reference date: ${report.referenceDate}`,
    `Timezone: ${report.timezone}`,
    `Validated at: ${report.validatedAt}`,
    '',
    report.summary,
    '',
    'Graph summary',
    `  relationships: ${report.graph.relationshipCount}`,
    `  equivalent edges: ${report.graph.equivalentEdgeCount}`,
    `  replaces edges: ${report.graph.replacesEdgeCount}`,
    `  equivalent clusters: ${report.graph.equivalentClusters.length}`,
    '',
  ]

  if (report.issues.length > 0) {
    lines.push('Issues')
    report.issues.forEach((issue, index) => {
      lines.push(formatIssue(issue, index))
    })
    lines.push('')
  }

  if (report.equivalentClusters.length > 0) {
    lines.push('Equivalent cluster traces')
    for (const trace of report.equivalentClusters) {
      lines.push(formatEquivalentClusterTrace(trace))
    }
    lines.push('')
  }

  if (report.alternativeFulfillmentClusters.length > 0) {
    lines.push('Alternative fulfillment cluster traces')
    for (const trace of report.alternativeFulfillmentClusters) {
      lines.push(formatAlternativeFulfillmentClusterTrace(trace))
    }
    lines.push('')
  }

  if (report.completionGroups.length > 0) {
    lines.push('Completion groups')
    for (const group of report.completionGroups) {
      lines.push(`- ${group.groupName} (${group.goalTitle ?? 'no goal'})`)
      lines.push(`  satisfied today: ${group.satisfiedToday}`)
      if (group.firstDivergence) {
        lines.push(`  divergence: ${group.firstDivergence.reason}`)
      }
    }
    lines.push('')
  }

  if (report.portfolioReplacements.length > 0) {
    lines.push('Portfolio replacements')
    for (const replacement of report.portfolioReplacements) {
      lines.push(
        `- ${replacement.sourceHabitName} → ${replacement.targetHabitName} (${replacement.relationshipId})`
      )
    }
  }

  return lines.join('\n')
}

export function serializeRelationshipValidationReport(report: RelationshipValidationReport): string {
  return JSON.stringify(report, null, 2)
}
