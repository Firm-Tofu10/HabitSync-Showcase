/**
 * Engineering Summary — sole owner of shared engineering presentation aggregates.
 *
 * Mirrors HabitPlatformSummary for the Engineering Platform:
 * Catalog entities → derived statistics / slices → Developer Workspace pages.
 *
 * Pages must consume buildEngineeringSummary() — they must not recompute
 * initiative counts, readiness progress, or architecture health rolls.
 */

import {
  ARCHITECTURE_DOC_LINKS,
  ARCHITECTURE_HEALTH,
  CURRENT_MILESTONE,
  DEVELOPER_UTILITIES,
  DEVELOPER_WORKSPACE_NAV,
  ENGINEERING_INITIATIVES,
  ENGINEERING_TIMELINE,
  INSPECTOR_CONTRACT_LINKS,
  KNOWN_ISSUE_SYSTEMS,
  KNOWN_ISSUES,
  PRODUCT_READINESS_STATUS_ORDER,
  PRODUCT_READINESS_TASKS,
} from './catalog'
import {
  documentMaturityLabel,
  healthSignalLabel,
  initiativeStatusLabel,
  issueStatusLabel,
  presentEngineeringStatus,
  readinessStatusLabel,
} from './language'
import type {
  ArchitectureDocLink,
  ArchitectureHealthSignal,
  CurrentMilestone,
  DeveloperUtility,
  DeveloperWorkspaceNavItem,
  EngineeringInitiative,
  EngineeringTimelineEvent,
  IssueSeverity,
  KnownIssue,
  KnownIssueSystem,
  ProductReadinessTask,
  ProductReadinessTaskStatus,
} from './types'

export type InitiativeCounts = {
  total: number
  planned: number
  active: number
  completed: number
  blocked: number
}

export type ReadinessCounts = {
  total: number
  done: number
  in_progress: number
  outstanding: number
  blocked: number
  /** 0–1 fraction of tasks marked done. */
  completionRate: number
}

export type RoadmapStatistics = {
  initiativeCounts: InitiativeCounts
  /** Average progress across all initiatives (0–1). */
  averageProgress: number
  /** Average progress across non-planned initiatives (0–1). */
  activeAverageProgress: number
  completionPercentLabel: string
  blockedInitiatives: EngineeringInitiative[]
  activeInitiatives: EngineeringInitiative[]
  completedInitiatives: EngineeringInitiative[]
  plannedInitiatives: EngineeringInitiative[]
}

export type EngineeringPipelineStageMeta = {
  id: string
  label: string
  /** Catalog / Platform field this stage will bind to when visualization ships. */
  sourceHint: string
}

/**
 * Shared engineering presentation model for all Developer Workspace pages.
 */
export type EngineeringSummary = {
  generatedAt: string
  planningAuthority: string
  nav: readonly DeveloperWorkspaceNavItem[]
  milestone: CurrentMilestone
  initiatives: readonly EngineeringInitiative[]
  roadmap: RoadmapStatistics
  architectureHealth: readonly ArchitectureHealthSignal[]
  architectureHealthByCategory: Record<string, ArchitectureHealthSignal[]>
  knownIssues: readonly KnownIssue[]
  issuesBySeverity: Record<IssueSeverity, KnownIssue[]>
  issuesBySystem: Record<KnownIssueSystem, KnownIssue[]>
  issuesByStatus: Record<'open' | 'mitigated' | 'watching', KnownIssue[]>
  openIssueCount: number
  readinessTasks: readonly ProductReadinessTask[]
  readinessByStatus: Record<ProductReadinessTaskStatus, ProductReadinessTask[]>
  readinessCounts: ReadinessCounts
  readinessStatusOrder: readonly ProductReadinessTaskStatus[]
  timeline: readonly EngineeringTimelineEvent[]
  architectureDocs: readonly ArchitectureDocLink[]
  utilities: readonly DeveloperUtility[]
  utilitiesByKind: Record<DeveloperUtility['kind'], DeveloperUtility[]>
  recentlyCompletedWork: string[]
  inspectorContractLinks: typeof INSPECTOR_CONTRACT_LINKS
  /**
   * Future Engineering Pipeline foundation — stage metadata only.
   * Visualization must consume Platform Summary for habit runtime; this list
   * is the engineering-side stage order contract.
   */
  pipelineStages: readonly EngineeringPipelineStageMeta[]
  labels: {
    initiativeStatus: typeof initiativeStatusLabel
    readinessStatus: typeof readinessStatusLabel
    issueStatus: typeof issueStatusLabel
    healthSignal: typeof healthSignalLabel
    documentMaturity: typeof documentMaturityLabel
    presentStatus: typeof presentEngineeringStatus
  }
}

function emptySeverityMap(): Record<IssueSeverity, KnownIssue[]> {
  return { critical: [], high: [], medium: [], low: [] }
}

function emptySystemMap(): Record<KnownIssueSystem, KnownIssue[]> {
  const map = {} as Record<KnownIssueSystem, KnownIssue[]>
  for (const system of KNOWN_ISSUE_SYSTEMS) {
    map[system] = []
  }
  return map
}

function buildRoadmapStatistics(
  initiatives: readonly EngineeringInitiative[]
): RoadmapStatistics {
  const planned = initiatives.filter((i) => i.status === 'planned')
  const active = initiatives.filter((i) => i.status === 'active')
  const completed = initiatives.filter((i) => i.status === 'completed')
  const blocked = initiatives.filter((i) => i.status === 'blocked')
  const averageProgress =
    initiatives.length === 0
      ? 0
      : initiatives.reduce((sum, i) => sum + i.progress, 0) / initiatives.length
  const scored = initiatives.filter((i) => i.status !== 'planned')
  const activeAverageProgress =
    scored.length === 0
      ? 0
      : scored.reduce((sum, i) => sum + i.progress, 0) / scored.length

  return {
    initiativeCounts: {
      total: initiatives.length,
      planned: planned.length,
      active: active.length,
      completed: completed.length,
      blocked: blocked.length,
    },
    averageProgress,
    activeAverageProgress,
    completionPercentLabel: `${Math.round(averageProgress * 100)}%`,
    blockedInitiatives: blocked,
    activeInitiatives: active,
    completedInitiatives: completed,
    plannedInitiatives: planned,
  }
}

function buildReadinessCounts(
  tasks: readonly ProductReadinessTask[]
): ReadinessCounts {
  const done = tasks.filter((t) => t.status === 'done').length
  const in_progress = tasks.filter((t) => t.status === 'in_progress').length
  const outstanding = tasks.filter((t) => t.status === 'outstanding').length
  const blocked = tasks.filter((t) => t.status === 'blocked').length
  const total = tasks.length
  return {
    total,
    done,
    in_progress,
    outstanding,
    blocked,
    completionRate: total === 0 ? 0 : done / total,
  }
}

const PIPELINE_STAGES: readonly EngineeringPipelineStageMeta[] = [
  { id: 'habit', label: 'Habit', sourceHint: 'habits row + archetype_config' },
  { id: 'archetype', label: 'Archetype', sourceHint: 'archetype registry' },
  { id: 'health', label: 'Health', sourceHint: 'HabitPlatformSummary.habitHealth' },
  {
    id: 'consistency',
    label: 'Consistency',
    sourceHint: 'HabitPlatformSummary.habitConsistency',
  },
  {
    id: 'performance',
    label: 'Performance',
    sourceHint: 'HabitPlatformSummary.habitPerformance',
  },
  {
    id: 'readiness',
    label: 'Readiness',
    sourceHint: 'HabitPlatformSummary.habitReadiness',
  },
  {
    id: 'coaching',
    label: 'Coaching',
    sourceHint: 'HabitPlatformSummary.habitCoaching',
  },
  {
    id: 'platform-summary',
    label: 'Platform Summary',
    sourceHint: 'HabitPlatformSummary + sharedPresentation',
  },
  {
    id: 'presentation',
    label: 'Dashboard / Overview',
    sourceHint: 'presentation consumers of Engineering + Platform Summary',
  },
] as const

/** Build the authoritative Engineering Summary from the Catalog. */
export function buildEngineeringSummary(): EngineeringSummary {
  const initiatives = ENGINEERING_INITIATIVES
  const roadmap = buildRoadmapStatistics(initiatives)

  const issuesBySeverity = emptySeverityMap()
  for (const issue of KNOWN_ISSUES) {
    issuesBySeverity[issue.severity].push(issue)
  }

  const issuesBySystem = emptySystemMap()
  for (const issue of KNOWN_ISSUES) {
    issuesBySystem[issue.system].push(issue)
  }

  const issuesByStatus: EngineeringSummary['issuesByStatus'] = {
    open: [],
    mitigated: [],
    watching: [],
  }
  for (const issue of KNOWN_ISSUES) {
    issuesByStatus[issue.status].push(issue)
  }

  const readinessByStatus = {
    done: [] as ProductReadinessTask[],
    in_progress: [] as ProductReadinessTask[],
    outstanding: [] as ProductReadinessTask[],
    blocked: [] as ProductReadinessTask[],
  }
  for (const task of PRODUCT_READINESS_TASKS) {
    readinessByStatus[task.status].push(task)
  }

  const architectureHealthByCategory: Record<string, ArchitectureHealthSignal[]> = {}
  for (const signal of ARCHITECTURE_HEALTH) {
    const list = architectureHealthByCategory[signal.category] ?? []
    list.push(signal)
    architectureHealthByCategory[signal.category] = list
  }

  const utilitiesByKind: EngineeringSummary['utilitiesByKind'] = {
    temporary: [],
    legacy: [],
    'migration-candidate': [],
    experimental: [],
  }
  for (const utility of DEVELOPER_UTILITIES) {
    utilitiesByKind[utility.kind].push(utility)
  }

  return {
    generatedAt: new Date().toISOString(),
    planningAuthority: 'docs/project/roadmap.md',
    nav: DEVELOPER_WORKSPACE_NAV,
    milestone: CURRENT_MILESTONE,
    initiatives,
    roadmap,
    architectureHealth: ARCHITECTURE_HEALTH,
    architectureHealthByCategory,
    knownIssues: KNOWN_ISSUES,
    issuesBySeverity,
    issuesBySystem,
    issuesByStatus,
    openIssueCount: issuesByStatus.open.length,
    readinessTasks: PRODUCT_READINESS_TASKS,
    readinessByStatus,
    readinessCounts: buildReadinessCounts(PRODUCT_READINESS_TASKS),
    readinessStatusOrder: PRODUCT_READINESS_STATUS_ORDER,
    timeline: ENGINEERING_TIMELINE,
    architectureDocs: ARCHITECTURE_DOC_LINKS,
    utilities: DEVELOPER_UTILITIES,
    utilitiesByKind,
    recentlyCompletedWork: CURRENT_MILESTONE.completed,
    inspectorContractLinks: INSPECTOR_CONTRACT_LINKS,
    pipelineStages: PIPELINE_STAGES,
    labels: {
      initiativeStatus: initiativeStatusLabel,
      readinessStatus: readinessStatusLabel,
      issueStatus: issueStatusLabel,
      healthSignal: healthSignalLabel,
      documentMaturity: documentMaturityLabel,
      presentStatus: presentEngineeringStatus,
    },
  }
}

/** Singleton helper for pages — Catalog is static for the session. */
let cachedSummary: EngineeringSummary | null = null

export function getEngineeringSummary(): EngineeringSummary {
  if (!cachedSummary) {
    cachedSummary = buildEngineeringSummary()
  }
  return cachedSummary
}

/** Test-only: clear Summary cache after Catalog mutations in tests. */
export function resetEngineeringSummaryCache(): void {
  cachedSummary = null
}
