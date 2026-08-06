/**
 * Engineering Catalog — entity schemas.
 *
 * The Catalog is the sole owner of curated engineering entities.
 * Engineering Summary derives presentation aggregates from these entities.
 * Developer Workspace pages must not author engineering state.
 */

export type EngineeringInitiativeStatus = 'planned' | 'active' | 'completed' | 'blocked'

export type EngineeringInitiativeCategory =
  | 'Platform'
  | 'Presentation'
  | 'Tooling'
  | 'Validation'
  | 'Architecture'

export type EngineeringInitiative = {
  id: string
  title: string
  description: string
  category: EngineeringInitiativeCategory
  priority: number
  status: EngineeringInitiativeStatus
  /** 0–1 completion fraction — Catalog-owned, not computed by pages. */
  progress: number
  milestoneId: string
  phase: string
  dependencies: string[]
  blockedBy: string[]
  documentation: string[]
  completionCriteria: string[]
  unlocks?: string[]
  owner?: string
  startedOn?: string
  completedOn?: string
}

export type IssueSeverity = 'critical' | 'high' | 'medium' | 'low'

export type KnownIssueSystem =
  | 'Consistency'
  | 'Platform Summary'
  | 'Presentation'
  | 'Logging'
  | 'Developer Tooling'
  | 'Documentation'
  | 'Architecture'
  | 'Product Readiness'

export type KnownIssue = {
  id: string
  severity: IssueSeverity
  title: string
  summary: string
  area: string
  system: KnownIssueSystem
  status: 'open' | 'mitigated' | 'watching'
}

export type ProductReadinessTaskStatus =
  | 'done'
  | 'in_progress'
  | 'outstanding'
  | 'blocked'

export type ProductReadinessTask = {
  id: string
  title: string
  status: ProductReadinessTaskStatus
  summary: string
}

export type EngineeringTimelineEvent = {
  id: string
  title: string
  era: string
  purpose: string
  documentation: string[]
  architecturalDecisions?: string[]
  followUpInitiatives?: string[]
  futureDependencies?: string[]
}

export type DocumentMaturity = 'draft' | 'active' | 'stable' | 'deprecated'

export type ArchitectureDocLink = {
  id: string
  title: string
  path: string
  category: string
  summary: string
  maturity: DocumentMaturity
}

export type ArchitectureHealthSignal = {
  id: string
  label: string
  status: 'healthy' | 'watch' | 'attention'
  detail: string
  category:
    | 'Architecture Ownership'
    | 'Engine Contracts'
    | 'Platform Summary'
    | 'Shared Presentation'
    | 'Presentation'
    | 'Engineering Platform'
    | 'Documentation'
    | 'Testing'
    | 'Known Issues'
    | 'Blocked Work'
}

export type CurrentMilestone = {
  id: string
  name: string
  phase: string
  summary: string
  completed: string[]
  current: string[]
  next: string[]
  /** What prevents advancing to the next milestone. */
  exitCriteria: string[]
}

export type DeveloperUtilityKind =
  | 'temporary'
  | 'legacy'
  | 'migration-candidate'
  | 'experimental'

export type DeveloperUtility = {
  id: string
  title: string
  kind: DeveloperUtilityKind
  summary: string
  path: string
  /** True when this utility is expected to become a permanent Engineering Platform capability. */
  expectedPermanent: boolean
}

export type DeveloperWorkspaceNavId =
  | 'overview'
  | 'roadmap'
  | 'milestone'
  | 'known-issues'
  | 'product-readiness'
  | 'timeline'
  | 'architecture'
  | 'engines'
  | 'habits'
  | 'logging'
  | 'activity'

export type DeveloperWorkspaceNavItem = {
  id: DeveloperWorkspaceNavId
  href: string
  label: string
  description: string
}

/** @deprecated Prefer EngineeringInitiative — kept as alias during migration. */
export type RoadmapInitiative = EngineeringInitiative
export type RoadmapInitiativeStatus = EngineeringInitiativeStatus
