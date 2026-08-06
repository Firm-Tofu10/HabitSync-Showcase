import { formatScenarioCategoryLabel } from '@/lib/analytics/classification/format'

import type { CoachNarrative, CoachingStyle } from '../ai-coaching'
import type { CoachingInsight } from '../coaching-insights'
import type { PracticeRecommendation } from '../practice-recommendations'
import type { ReconciledCategoryState } from './types'

function buildRecoveryNarrative(input: {
  state: ReconciledCategoryState
  recommendation: PracticeRecommendation | null
  generatedAt: string
}): CoachNarrative {
  const label = formatScenarioCategoryLabel(input.state.category)
  const scenarios =
    input.recommendation?.suggestedScenarios.slice(0, 2).join(', ') ??
    'recent scenarios from this category'

  const title =
    input.state.narrativeHint === 'consolidation'
      ? 'Consolidate Recent Gains'
      : 'Recovery Momentum'

  const summary =
    input.state.narrativeHint === 'consolidation'
      ? `${label} produced positive recent blocks. Consolidate with focused repetition on ${scenarios} before shifting priorities.`
      : `${label} is showing recovery credit from improving form and recent session evidence. Reinforce with ${scenarios}.`

  return {
    narrativeId: `reconciliation:narrative:${input.state.category}`,
    category: input.state.category,
    title,
    summary,
    explanation: `Reconciliation layer detected recovery credit (${input.state.recoveryCredit}/100) with lifecycle state ${input.state.lifecycleState ?? 'unknown'}. Session evidence: ${input.state.sessionEvidence}.`,
    supportingEvidence: [
      {
        label: 'Recovery credit',
        value: String(input.state.recoveryCredit),
      },
      {
        label: 'Coaching alignment',
        value: input.state.coachingAlignment,
      },
    ],
    recommendationSummary: scenarios,
    confidence: input.state.recoveryCredit >= 60 ? 'HIGH' : 'MEDIUM',
    generatedAt: input.generatedAt,
  }
}

function augmentNarrative(
  narrative: CoachNarrative,
  state: ReconciledCategoryState
): CoachNarrative {
  if (state.coachingAlignment !== 'conflicted') {
    return narrative
  }

  return {
    ...narrative,
    explanation: `${narrative.explanation} Reconciliation note: recent session blocks suggest recovery even though category rollups still look weak.`,
  }
}

/**
 * Add recovery/consolidation narratives and explain improving categories.
 */
export function reconcileCoachNarratives(input: {
  baseNarratives: CoachNarrative[]
  categoryStates: ReconciledCategoryState[]
  recommendations: PracticeRecommendation[]
  insights: CoachingInsight[]
  style?: CoachingStyle
  referenceDate?: string
}): CoachNarrative[] {
  const generatedAt = input.referenceDate ?? new Date().toISOString()
  const stateByCategory = new Map(
    input.categoryStates.map((state) => [state.category, state])
  )

  const augmented = input.baseNarratives.map((narrative) => {
    const state = stateByCategory.get(narrative.category)
    if (!state) return narrative
    return augmentNarrative(narrative, state)
  })

  const extra: CoachNarrative[] = []

  for (const state of input.categoryStates) {
    if (
      state.narrativeHint !== 'consolidation' &&
      state.narrativeHint !== 'recovery' &&
      state.narrativeHint !== 'reinforcement'
    ) {
      continue
    }

    if (state.recoveryCredit < 45 && state.lifecycleState !== 'improving') {
      continue
    }

    const hasCategoryNarrative = augmented.some(
      (narrative) => narrative.category === state.category
    )
    const hasRecoveryInsight = input.insights.some(
      (insight) =>
        insight.category === state.category &&
        (insight.insightType === 'RECOVERING_SKILL' ||
          insight.insightType === 'NEAR_PEAK_SKILL')
    )

    if (hasCategoryNarrative && hasRecoveryInsight) {
      continue
    }

    const recommendation =
      input.recommendations.find(
        (item) => item.category === state.category
      ) ?? null

    extra.push(
      buildRecoveryNarrative({
        state,
        recommendation,
        generatedAt,
      })
    )
  }

  return [...extra, ...augmented].slice(0, 12)
}
