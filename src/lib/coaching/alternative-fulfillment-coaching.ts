import type { AlternativeFulfillmentContributor } from '@/lib/habits/alternative-fulfillment'

export function buildAlternativeFulfillmentCoachingAugmentation(input: {
  clusterLabel: string
  satisfied: boolean
  contributors: readonly AlternativeFulfillmentContributor[]
  clusterProgress: number
  targetCount: number
}): { primarySummary?: string; recommendedFocus?: string } | null {
  if (!input.satisfied) {
    return null
  }

  const contributorLabels = input.contributors
    .filter((contributor) => contributor.individualProgress > 0)
    .map((contributor) => {
      if (contributor.individualProgress === 1) {
        return contributor.habitName
      }
      return `${contributor.habitName} ×${contributor.individualProgress}`
    })

  const mixLabel =
    contributorLabels.length > 1
      ? `a healthy mix of ${contributorLabels.slice(0, -1).join(', ')} and ${contributorLabels.at(-1)}`
      : contributorLabels[0] ?? 'your habits'

  return {
    primarySummary: `Excellent job maintaining ${input.clusterLabel.toLowerCase()} this week.`,
    recommendedFocus: `You reached your weekly target using ${mixLabel}.`,
  }
}
