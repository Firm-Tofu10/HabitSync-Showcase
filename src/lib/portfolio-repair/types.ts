import type { ActivityArchetypeId } from '@/lib/archetypes/types'
import type { Database } from '@/lib/database.types'
import type { HabitRelationship } from '@/lib/habits/habit-relationship-types'

export type PortfolioRepairCategory =
  | 'archetypes'
  | 'metrics'
  | 'expectations'
  | 'relationships'
  | 'completion_groups'
  | 'capacity'
  | 'logging'
  | 'presentation'

export type PortfolioDriftSeverity = 'error' | 'warning'

export type PortfolioDriftItem = {
  category: PortfolioRepairCategory
  severity: PortfolioDriftSeverity
  code: string
  message: string
  repairable: boolean
  habitId?: string
  habitName?: string
  goalId?: string
  goalTitle?: string
}

export type InspectedHabit = {
  id: string
  name: string
  activityArchetypeId: string | null
  archetypeConfig: unknown
  isActive: boolean
}

export type InspectedMetric = {
  id: string
  habitId: string
  name: string
  unit: string | null
}

export type InspectedGoal = {
  id: string
  title: string
  config: unknown
  displayOrder: number
}

export type InspectedGoalHabitAssociation = {
  habitId: string
  goalId: string
}

export type PortfolioInspectionSnapshot = {
  userId: string
  inspectedAt: string
  habits: InspectedHabit[]
  metrics: InspectedMetric[]
  goals: InspectedGoal[]
  goalHabitAssociations: InspectedGoalHabitAssociation[]
  relationships: HabitRelationship[]
}

export type PortfolioCategoryHealth = {
  category: PortfolioRepairCategory
  status: 'healthy' | 'drift_detected'
  issueCount: number
  repairableCount: number
  items: PortfolioDriftItem[]
}

export type PortfolioRepairReport = {
  userId: string
  mode: 'dry_run' | 'write'
  inspectedAt: string
  completedAt: string
  overallStatus: 'healthy' | 'repairs_applied' | 'needs_attention'
  portfolioHealth: PortfolioCategoryHealth[]
  driftBefore: PortfolioDriftItem[]
  driftAfter: PortfolioDriftItem[]
  repairsApplied: PortfolioRepairActionSummary | null
  summary: string
}

export type PortfolioRepairActionSummary = {
  goalsCreated: number
  habitsCreated: number
  habitsRenamed: number
  habitsUpdated: number
  associationsCreated: number
  relationshipsCreated: number
  relationshipsRemoved: number
  habitsRetired: number
  completionGroupsUpdated: number
}

export type PortfolioRepairOptions = {
  dryRun: boolean
  referenceDate?: string
}

export type ExpectedPortfolioHabit = {
  specName: string
  legacyNames: readonly string[]
  expectedArchetypeId: ActivityArchetypeId
  cadence: string
}

export type ExpectedCompletionGroup = {
  goalTitle: string
  name: string
  memberHabitNames: readonly string[]
}

export type PortfolioContract = {
  habits: ExpectedPortfolioHabit[]
  completionGroups: ExpectedCompletionGroup[]
  vacationActiveHabitNames: readonly string[]
  vacationPausedHabitNames: readonly string[]
}

export type HabitRow = Database['public']['Tables']['habits']['Row']
