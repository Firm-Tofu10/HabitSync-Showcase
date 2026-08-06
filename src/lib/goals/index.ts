export {
  GOAL_STATUSES,
  GoalDomainError,
  GoalHabitAssociationError,
  GoalNotFoundError,
} from './types'

export type {
  CreateGoalInput,
  Goal,
  GoalHabitLink,
  GoalStatus,
  ListGoalsOptions,
  UpdateGoalInput,
} from './types'

export {
  applyGoalStatusTransition,
  assertGoalStatusTransition,
  canTransitionGoalStatus,
  isGoalVisibleInActiveLists,
} from './lifecycle'

export {
  createInMemoryGoalRepository,
  type GoalRepository,
  type GoalRepositoryClock,
} from './goal-repository'

export { createSupabaseGoalRepository } from './supabase-goal-repository'

export {
  composeGoalHealthSummary,
  goalHealthStatusColor,
  GOAL_HEALTH_STATUSES,
  presentGoalHealthStatusLabel,
} from './goal-health'

export { generateGoalReview } from './goal-review'

export type {
  GoalHealthContributor,
  GoalHealthEvidence,
  GoalHealthOverallStatus,
  GoalHealthSummary,
} from './goal-health'
