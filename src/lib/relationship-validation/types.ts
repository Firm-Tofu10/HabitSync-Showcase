import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import type { LogDisplayRecord } from '@/lib/analytics/types'
import type { Database } from '@/lib/database.types'
import type { GoalDashboardIndex } from '@/lib/goals/goal-dashboard'
import type { GoalCompletionGroupPresentation } from '@/lib/goals/goal-completion-groups'
import type { HabitRelationship } from '@/lib/habits/habit-relationship-types'
import type { Goal } from '@/lib/goals/types'
import type { CapacityContext } from '@/lib/capacity'

export type RelationshipValidationStatus = 'PASS' | 'WARNING' | 'FAIL'

export type RelationshipValidationSeverity = 'error' | 'warning' | 'info'

export type RelationshipValidationCategory =
  | 'graph'
  | 'equivalent'
  | 'alternative_fulfillment'
  | 'completion_group'
  | 'portfolio_replacement'
  | 'propagation'

export type RelationshipValidationIssue = {
  severity: RelationshipValidationSeverity
  category: RelationshipValidationCategory
  code: string
  message: string
  relationshipIds?: string[]
  habitIds?: string[]
  goalIds?: string[]
  module: string
  recommendedFix: string
}

export type EquivalentClusterDirectionality = 'none' | 'unidirectional' | 'bidirectional'

export type EquivalentMemberPropagation = {
  habitId: string
  habitName: string
  weeklyLogCount: number
  dailyLogCount: number
  progressCount: number | null
  targetCount: number | null
  evaluationState: string | null
  expectationSatisfied: boolean
  focusRemaining: boolean
  focusCompletedToday: boolean
  focusNeedsPlanning: boolean
  dashboardSection: 'remaining' | 'completed_today' | 'needs_planning' | null
}

export type EquivalentClusterTrace = {
  clusterId: string
  memberHabitIds: string[]
  memberHabitNames: string[]
  relationshipIds: string[]
  directionality: EquivalentClusterDirectionality
  duplicateEdgePairs: Array<{ sourceHabitId: string; targetHabitId: string; relationshipIds: string[] }>
  weeklyLogsByHabitId: Record<string, number>
  combinedWeeklyLogs: number
  dailyLogsByHabitId: Record<string, number>
  members: EquivalentMemberPropagation[]
  equivalentAggregation: {
    combinedProgress: number
    combinedTarget: number | null
    anyMemberSatisfied: boolean
    clusterSatisfiedViaFocus: boolean
  }
  firstDivergence: RelationshipPropagationDivergence | null
}

export type RelationshipPropagationDivergence = {
  habitId: string
  habitName: string
  field: string
  expected: unknown
  actual: unknown
  module: string
  function: string
  reason: string
}

export type CompletionGroupValidationTrace = {
  groupId: string
  groupName: string
  goalId: string | null
  goalTitle: string | null
  memberHabitIds: string[]
  satisfiedToday: boolean
  satisfiedByHabitId: string | null
  memberExpectationSatisfied: Record<string, boolean>
  firstDivergence: RelationshipPropagationDivergence | null
}

export type PortfolioReplacementTrace = {
  relationshipId: string
  sourceHabitId: string
  targetHabitId: string
  sourceHabitName: string
  targetHabitName: string
  sourceActive: boolean
  targetActive: boolean
}

export type RelationshipGraphSummary = {
  relationshipCount: number
  equivalentEdgeCount: number
  replacesEdgeCount: number
  normalizedEquivalentEdges: Array<{ leftHabitId: string; rightHabitId: string; relationshipIds: string[] }>
  equivalentClusters: Array<{ clusterId: string; memberHabitIds: string[] }>
  duplicateEdges: RelationshipValidationIssue[]
  orphanReferences: RelationshipValidationIssue[]
  asymmetricEquivalents: RelationshipValidationIssue[]
  replacesCycles: RelationshipValidationIssue[]
  clusterSplits: RelationshipValidationIssue[]
}

export type AlternativeFulfillmentClusterTrace = {
  clusterId: string
  clusterLabel: string
  memberHabitIds: string[]
  memberHabitNames: string[]
  relationshipIds: string[]
  clusterProgress: number
  targetProgress: number | null
  satisfied: boolean
  aggregationType: 'sessions' | 'minutes' | 'days'
  members: Array<{
    habitId: string
    habitName: string
    individualProgress: number
    clusterProgress: number | null
    targetCount: number | null
    evaluationState: string | null
    expectationSatisfied: boolean
    isRepresentative: boolean
  }>
  firstDivergence: RelationshipPropagationDivergence | null
}

export type RelationshipValidationReport = {
  userId: string
  referenceDate: string
  timezone: string
  validatedAt: string
  overallStatus: RelationshipValidationStatus
  issues: RelationshipValidationIssue[]
  graph: RelationshipGraphSummary
  equivalentClusters: EquivalentClusterTrace[]
  alternativeFulfillmentClusters: AlternativeFulfillmentClusterTrace[]
  completionGroups: CompletionGroupValidationTrace[]
  portfolioReplacements: PortfolioReplacementTrace[]
  summary: string
}

export type HabitRow = Database['public']['Tables']['habits']['Row']

export type RelationshipValidationInput = {
  userId: string
  referenceDate: string
  timezone: string
  habits: readonly HabitRow[]
  relationships: readonly HabitRelationship[]
  goals: readonly Goal[]
  goalHabitMap: Readonly<Record<string, string>>
  platformSummaries: readonly HabitPlatformSummary[]
  logsByHabitId: ReadonlyMap<string, readonly LogDisplayRecord[]>
  goalIndex: GoalDashboardIndex | null
  capacity?: CapacityContext
}

export type CompletionGroupConfigLike = {
  id: string
  name: string
  memberHabitIds: string[]
  goalId: string
  goalTitle: string
}
