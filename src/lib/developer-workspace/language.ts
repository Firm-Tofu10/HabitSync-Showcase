/**
 * Engineering Language Contract
 *
 * Canonical vocabulary for the Engineering Platform — the engineering equivalent
 * of the Presentation Language Contract. Developer Workspace pages must consume
 * these labels; they must not invent alternate status or concept names.
 *
 * @see docs/developer-workspace/engineering-language-contract.md
 */

export const ENGINEERING_STATUS = {
  planned: 'Planned',
  active: 'Active',
  in_progress: 'In Progress',
  watching: 'Watching',
  blocked: 'Blocked',
  completed: 'Completed',
  deprecated: 'Deprecated',
  outstanding: 'Outstanding',
  open: 'Open',
  mitigated: 'Mitigated',
  done: 'Completed',
  healthy: 'Healthy',
  watch: 'Watching',
  attention: 'Needs Attention',
  draft: 'Draft',
  stable: 'Stable',
} as const

export type EngineeringStatusKey = keyof typeof ENGINEERING_STATUS

export const ENGINEERING_CONCEPTS = {
  initiative: 'Initiative',
  milestone: 'Milestone',
  phase: 'Phase',
  productReadiness: 'Product Readiness',
  validation: 'Validation',
  architectureHealth: 'Architecture Health',
  engineeringCatalog: 'Engineering Catalog',
  engineeringSummary: 'Engineering Summary',
  engineeringPlatform: 'Engineering Platform',
} as const

export function presentEngineeringStatus(key: EngineeringStatusKey | string): string {
  if (key in ENGINEERING_STATUS) {
    return ENGINEERING_STATUS[key as EngineeringStatusKey]
  }
  return key.replace(/_/g, ' ')
}

/** Map catalog initiative status → language contract key. */
export function initiativeStatusLabel(
  status: 'planned' | 'active' | 'completed' | 'blocked'
): string {
  switch (status) {
    case 'active':
      return ENGINEERING_STATUS.active
    case 'completed':
      return ENGINEERING_STATUS.completed
    case 'blocked':
      return ENGINEERING_STATUS.blocked
    case 'planned':
    default:
      return ENGINEERING_STATUS.planned
  }
}

export function readinessStatusLabel(
  status: 'done' | 'in_progress' | 'outstanding' | 'blocked'
): string {
  switch (status) {
    case 'done':
      return ENGINEERING_STATUS.done
    case 'in_progress':
      return ENGINEERING_STATUS.in_progress
    case 'outstanding':
      return ENGINEERING_STATUS.outstanding
    case 'blocked':
      return ENGINEERING_STATUS.blocked
  }
}

export function issueStatusLabel(status: 'open' | 'mitigated' | 'watching'): string {
  switch (status) {
    case 'open':
      return ENGINEERING_STATUS.open
    case 'mitigated':
      return ENGINEERING_STATUS.mitigated
    case 'watching':
      return ENGINEERING_STATUS.watching
  }
}

export function healthSignalLabel(status: 'healthy' | 'watch' | 'attention'): string {
  return ENGINEERING_STATUS[status]
}

export function documentMaturityLabel(
  maturity: 'draft' | 'active' | 'stable' | 'deprecated'
): string {
  switch (maturity) {
    case 'draft':
      return ENGINEERING_STATUS.draft
    case 'active':
      return ENGINEERING_STATUS.active
    case 'stable':
      return ENGINEERING_STATUS.stable
    case 'deprecated':
      return ENGINEERING_STATUS.deprecated
  }
}
