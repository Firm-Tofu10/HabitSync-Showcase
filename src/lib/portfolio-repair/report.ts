import type { PortfolioRepairCategory, PortfolioCategoryHealth, PortfolioDriftItem, PortfolioRepairReport } from './types'

const CATEGORY_ORDER: PortfolioRepairCategory[] = [
  'archetypes',
  'metrics',
  'expectations',
  'relationships',
  'completion_groups',
  'capacity',
  'logging',
  'presentation',
]

const CATEGORY_LABELS: Record<PortfolioRepairCategory, string> = {
  archetypes: 'Archetypes',
  metrics: 'Metrics',
  expectations: 'Expectations',
  relationships: 'Relationships',
  completion_groups: 'Completion Groups',
  capacity: 'Capacity',
  logging: 'Logging',
  presentation: 'Presentation',
}

export function buildCategoryHealth(
  driftItems: readonly PortfolioDriftItem[]
): PortfolioCategoryHealth[] {
  return CATEGORY_ORDER.map((category) => {
    const items = driftItems.filter((item) => item.category === category)
    return {
      category,
      status: items.length === 0 ? 'healthy' : 'drift_detected',
      issueCount: items.length,
      repairableCount: items.filter((item) => item.repairable).length,
      items,
    }
  })
}

export function resolveOverallStatus(input: {
  mode: 'dry_run' | 'write'
  driftBefore: readonly PortfolioDriftItem[]
  driftAfter: readonly PortfolioDriftItem[]
  repairsApplied: boolean
}): PortfolioRepairReport['overallStatus'] {
  if (input.driftAfter.length === 0) {
    return 'healthy'
  }

  if (input.mode === 'write' && input.repairsApplied && input.driftAfter.length < input.driftBefore.length) {
    const remainingNonRepairable = input.driftAfter.some((item) => !item.repairable)
    if (remainingNonRepairable) {
      return 'needs_attention'
    }
    return 'repairs_applied'
  }

  return 'needs_attention'
}

export function buildPortfolioRepairSummary(report: PortfolioRepairReport): string {
  const lines: string[] = [
    `Portfolio Repair — ${report.mode === 'dry_run' ? 'DRY RUN' : 'WRITE'}`,
    `Overall: ${report.overallStatus.toUpperCase()}`,
    `Drift before: ${report.driftBefore.length}`,
    `Drift after: ${report.driftAfter.length}`,
    '',
    'Portfolio Health:',
  ]

  for (const health of report.portfolioHealth) {
    const label = CATEGORY_LABELS[health.category]
    const status =
      health.status === 'healthy'
        ? 'Healthy'
        : `${health.issueCount} issue(s), ${health.repairableCount} repairable`
    lines.push(`  ${label}: ${status}`)
  }

  if (report.repairsApplied) {
    lines.push('')
    lines.push('Repairs applied:')
    lines.push(`  habits updated: ${report.repairsApplied.habitsUpdated}`)
    lines.push(`  habits created: ${report.repairsApplied.habitsCreated}`)
    lines.push(`  habits renamed: ${report.repairsApplied.habitsRenamed}`)
    lines.push(`  relationships created: ${report.repairsApplied.relationshipsCreated}`)
    lines.push(`  relationships removed: ${report.repairsApplied.relationshipsRemoved}`)
    lines.push(`  completion groups updated: ${report.repairsApplied.completionGroupsUpdated}`)
  }

  if (report.driftAfter.length > 0) {
    lines.push('')
    lines.push('Remaining drift:')
    for (const item of report.driftAfter) {
      lines.push(`  [${item.category}] ${item.code}: ${item.message}`)
    }
  }

  return lines.join('\n')
}

export function formatPortfolioRepairReport(report: PortfolioRepairReport): string {
  return buildPortfolioRepairSummary(report)
}

export { CATEGORY_LABELS }
