import type { SupabaseClient } from '@supabase/supabase-js'

import type { Database } from '@/lib/database.types'
import type { ReviewHorizon } from '@/lib/time/review-period'

import {
  mapGoalReviewRowToArtifact,
  mapGoalReviewToInsertRow,
} from './goal-review-persistence'
import type { GoalReviewRepository, SaveGoalReviewInput } from './types'

export function createSupabaseGoalReviewRepository(
  supabase: SupabaseClient<Database>
): GoalReviewRepository {
  return {
    async save(input: SaveGoalReviewInput) {
      const id = crypto.randomUUID()
      const row = mapGoalReviewToInsertRow(input, id)

      const { data, error } = await supabase
        .from('goal_review_artifacts')
        .upsert(row, {
          onConflict: 'goal_id,horizon,period_start_date_key,period_end_date_key',
        })
        .select('*')
        .single()

      if (error) {
        throw new Error(error.message)
      }

      return mapGoalReviewRowToArtifact(data)
    },

    async listForGoal(goalId, userId) {
      const { data, error } = await supabase
        .from('goal_review_artifacts')
        .select('*')
        .eq('goal_id', goalId)
        .eq('user_id', userId)
        .order('generated_at', { ascending: false })

      if (error) {
        throw new Error(error.message)
      }

      return (data ?? []).map(mapGoalReviewRowToArtifact)
    },

    async fetchLatest(goalId, userId, horizon?: ReviewHorizon) {
      let query = supabase
        .from('goal_review_artifacts')
        .select('*')
        .eq('goal_id', goalId)
        .eq('user_id', userId)
        .order('generated_at', { ascending: false })
        .limit(1)

      if (horizon) {
        query = query.eq('horizon', horizon)
      }

      const { data, error } = await query.maybeSingle()

      if (error) {
        throw new Error(error.message)
      }

      return data ? mapGoalReviewRowToArtifact(data) : null
    },
  }
}
