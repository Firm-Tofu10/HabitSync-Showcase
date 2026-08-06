'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import { generateGoalReview } from '@/lib/goals/goal-review'
import type { GoalPortfolioSummary } from '@/lib/goals/goal-dashboard'
import {
  createSupabaseGoalReviewRepository,
  type GoalReviewArtifact,
  type GoalReviewRepository,
} from '@/lib/product-memory'
import type { ReviewHorizon } from '@/lib/time/review-period'
import { supabase } from '@/lib/supabase'

export function useGoalReviews(
  userId: string | null,
  goalId: string | null,
  portfolio: GoalPortfolioSummary | null,
  referenceDate: string,
  timezone = 'UTC'
) {
  const [reviews, setReviews] = useState<GoalReviewArtifact[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const repository = useMemo<GoalReviewRepository>(
    () => createSupabaseGoalReviewRepository(supabase),
    []
  )

  const reload = useCallback(async () => {
    if (!userId || !goalId) {
      setReviews([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    try {
      setReviews(await repository.listForGoal(goalId, userId))
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Failed to load reviews')
      setReviews([])
    } finally {
      setLoading(false)
    }
  }, [goalId, repository, userId])

  useEffect(() => {
    void reload()
  }, [reload])

  const generateReview = useCallback(
    async (horizon: ReviewHorizon) => {
      if (!userId || !goalId || !portfolio) {
        return null
      }

      setBusy(true)
      setError(null)

      try {
        const draft = generateGoalReview({
          userId,
          goal: portfolio.goal,
          portfolio,
          horizon,
          referenceDate,
          timezone,
        })
        const saved = await repository.save(draft)
        await reload()
        return saved
      } catch (generationError) {
        setError(
          generationError instanceof Error ? generationError.message : 'Failed to generate review'
        )
        return null
      } finally {
        setBusy(false)
      }
    },
    [goalId, portfolio, referenceDate, reload, repository, timezone, userId]
  )

  const latestReview = reviews[0] ?? null
  const previousReviews = reviews.slice(1)

  return {
    reviews,
    latestReview,
    previousReviews,
    loading,
    busy,
    error,
    reload,
    generateReview,
  }
}
