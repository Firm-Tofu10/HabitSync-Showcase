import type { GoalHealthContributor, GoalHealthSummary } from '@/lib/goals/goal-health'
import type { ReviewHorizon, ReviewPeriod } from '@/lib/time/review-period'

export type GoalReviewEvidence = {
  label: string
  value: string
  source: string
}

export type GoalReviewAchievement = {
  habitId: string
  habitName: string
  summary: string
  source: string
}

export type GoalReviewConcern = {
  habitId: string
  habitName: string
  summary: string
  source: string
}

/**
 * Product Memory artifact for a completed Goal Review period.
 * @see docs/architecture/experience-architecture/product-memory.md
 */
export type GoalReviewArtifact = {
  id: string
  userId: string
  goalId: string
  reviewPeriod: ReviewPeriod
  startDate: string
  endDate: string
  generatedAt: string
  goalHealth: GoalHealthSummary
  strongestHabits: GoalHealthContributor[]
  weakestHabits: GoalHealthContributor[]
  achievements: GoalReviewAchievement[]
  concerns: GoalReviewConcern[]
  evidence: GoalReviewEvidence[]
  generatedSummary: string
}

export type SaveGoalReviewInput = Omit<GoalReviewArtifact, 'id'>

export type GoalReviewRepository = {
  save(input: SaveGoalReviewInput): Promise<GoalReviewArtifact>
  listForGoal(goalId: string, userId: string): Promise<GoalReviewArtifact[]>
  fetchLatest(
    goalId: string,
    userId: string,
    horizon?: ReviewHorizon
  ): Promise<GoalReviewArtifact | null>
}
