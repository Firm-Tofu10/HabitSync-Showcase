import { resolveCalendarReferenceDate } from '@/lib/logs'
import { formatScenarioCategoryLabel } from '@/lib/analytics/classification/format'
import type { ScenarioCategory } from '@/lib/analytics/classification/types'

import type { PracticeRecommendation } from '../practice-recommendations'
import { buildScenarioPracticeCandidates, selectScenariosForCategory } from '../practice-recommendations'
import type { LogDisplayRecord } from '../types'
import type { ReconciledCategoryState } from './types'

function buildConsolidationRecommendation(input: {
  category: ScenarioCategory
  scenarios: string[]
  referenceDate: string
}): PracticeRecommendation {
  const label = formatScenarioCategoryLabel(input.category)

  return {
    category: input.category,
    priority: 0,
    recommendationScore: 42,
    recommendationType: 'reinforce',
    reason: `${label} showed recent successful practice — consolidate gains before shifting focus.`,
    reasons: [
      'Recent positive session blocks detected.',
      'Consolidation recommended to stabilize improvement.',
    ],
    suggestedScenarios: input.scenarios.slice(0, 2),
    supportingEvidence: [
      {
        label: 'Reconciliation',
        value: 'Recent block evidence supports consolidation.',
      },
    ],
    weaknessScore: 0,
    severity: 'low',
  }
}

function buildReinforcementRecommendation(input: {
  category: ScenarioCategory
  scenarios: string[]
}): PracticeRecommendation {
  const label = formatScenarioCategoryLabel(input.category)

  return {
    category: input.category,
    priority: 0,
    recommendationScore: 38,
    recommendationType: 'reinforce',
    reason: `${label} is improving — reinforce with focused repetition.`,
    reasons: ['Form and lifecycle signals indicate recovery in progress.'],
    suggestedScenarios: input.scenarios.slice(0, 2),
    supportingEvidence: [
      {
        label: 'Reconciliation',
        value: 'Recovery credit supports reinforcement.',
      },
    ],
    weaknessScore: 0,
    severity: 'low',
  }
}

/**
 * Align recommendations with recent successful practice and recovery credit.
 */
export function reconcilePracticeRecommendations(input: {
  baseRecommendations: PracticeRecommendation[]
  categoryStates: ReconciledCategoryState[]
  logs: LogDisplayRecord[]
  referenceDate?: string
}): PracticeRecommendation[] {
  const referenceDate =
    resolveCalendarReferenceDate(input.referenceDate)
  const candidates = buildScenarioPracticeCandidates(input.logs, referenceDate)
  const stateByCategory = new Map(
    input.categoryStates.map((state) => [state.category, state])
  )

  let recommendations = [...input.baseRecommendations]

  for (const state of input.categoryStates) {
    const scenarios = selectScenariosForCategory(state.category, candidates, 2)

    if (
      state.narrativeHint === 'consolidation' &&
      state.sessionEvidence !== 'none' &&
      state.recoveryCredit >= 45
    ) {
      recommendations = recommendations.filter(
        (recommendation) =>
          !(
            recommendation.category === state.category &&
            recommendation.recommendationType === 'recover'
          )
      )

      if (
        !recommendations.some(
          (recommendation) =>
            recommendation.category === state.category &&
            recommendation.reason.includes('consolidate')
        )
      ) {
        recommendations.unshift(
          buildConsolidationRecommendation({
            category: state.category,
            scenarios,
            referenceDate,
          })
        )
      }
      continue
    }

    if (
      state.narrativeHint === 'reinforcement' ||
      state.lifecycleState === 'improving'
    ) {
      if (
        !recommendations.some(
          (recommendation) => recommendation.category === state.category
        ) &&
        scenarios.length > 0
      ) {
        recommendations.push(
          buildReinforcementRecommendation({
            category: state.category,
            scenarios,
          })
        )
      }
    }
  }

  return recommendations
    .sort((a, b) => {
      if (b.recommendationScore !== a.recommendationScore) {
        return b.recommendationScore - a.recommendationScore
      }
      return a.priority - b.priority
    })
    .map((recommendation, index) => ({
      ...recommendation,
      priority: index + 1,
    }))
}
