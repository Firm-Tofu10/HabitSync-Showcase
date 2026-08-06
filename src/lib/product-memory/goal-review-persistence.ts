import type { Database, Json } from '@/lib/database.types'

import type { GoalReviewArtifact, SaveGoalReviewInput } from './types'

export type GoalReviewArtifactRow = Database['public']['Tables']['goal_review_artifacts']['Row']
export type GoalReviewArtifactInsert =
  Database['public']['Tables']['goal_review_artifacts']['Insert']

export function mapGoalReviewRowToArtifact(row: GoalReviewArtifactRow): GoalReviewArtifact {
  const payload = row.payload as GoalReviewArtifact
  return {
    ...payload,
    id: row.id,
    userId: row.user_id,
    goalId: row.goal_id,
  }
}

export function mapGoalReviewToInsertRow(
  input: SaveGoalReviewInput,
  id: string
): GoalReviewArtifactInsert {
  const payload: GoalReviewArtifact = {
    id,
    ...input,
  }

  return {
    id,
    user_id: input.userId,
    goal_id: input.goalId,
    horizon: input.reviewPeriod.horizon,
    reference_date: input.reviewPeriod.referenceDate,
    period_start_date_key: input.reviewPeriod.periodStartDateKey,
    period_end_date_key: input.reviewPeriod.periodEndDateKey,
    timezone: input.reviewPeriod.timezone,
    generated_at: input.generatedAt,
    payload: payload as unknown as Json,
  }
}
