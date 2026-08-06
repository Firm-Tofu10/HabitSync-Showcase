import type { ReviewHorizon } from '@/lib/time/review-period'

import type { GoalReviewArtifact, GoalReviewRepository, SaveGoalReviewInput } from './types'

export type GoalReviewRepositoryClock = () => string

function sortReviewsNewestFirst(reviews: GoalReviewArtifact[]): GoalReviewArtifact[] {
  return [...reviews].sort((left, right) => right.generatedAt.localeCompare(left.generatedAt))
}

export function createInMemoryGoalReviewRepository(
  clock: GoalReviewRepositoryClock = () => new Date().toISOString()
): GoalReviewRepository {
  const artifacts = new Map<string, GoalReviewArtifact>()

  return {
    async save(input) {
      const artifact: GoalReviewArtifact = {
        id: crypto.randomUUID(),
        ...input,
        generatedAt: input.generatedAt || clock(),
      }
      artifacts.set(artifact.id, artifact)
      return artifact
    },

    async listForGoal(goalId, userId) {
      return sortReviewsNewestFirst(
        [...artifacts.values()].filter(
          (artifact) => artifact.goalId === goalId && artifact.userId === userId
        )
      )
    },

    async fetchLatest(goalId, userId, horizon?: ReviewHorizon) {
      const reviews = await this.listForGoal(goalId, userId)
      if (!horizon) {
        return reviews[0] ?? null
      }
      return reviews.find((review) => review.reviewPeriod.horizon === horizon) ?? null
    },
  }
}
