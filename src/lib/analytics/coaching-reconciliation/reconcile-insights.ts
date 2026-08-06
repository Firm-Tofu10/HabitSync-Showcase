import { formatScenarioCategoryLabel } from '@/lib/analytics/classification/format'

import type { CoachingInsight, CoachingInsightPriority } from '../coaching-insights'
import type { ReconciledCategoryState } from './types'

function downgradePriority(priority: CoachingInsightPriority): CoachingInsightPriority {
  if (priority === 'high') return 'medium'
  if (priority === 'medium') return 'low'
  return 'low'
}

function buildRecoveryInsight(
  state: ReconciledCategoryState,
  generatedAt: string
): CoachingInsight {
  const label = formatScenarioCategoryLabel(state.category)

  return {
    insightId: `reconciliation:recovery:${state.category}`,
    insightType: 'RECOVERING_SKILL',
    category: state.category,
    priority: 'medium',
    severity: 'low',
    title: 'Recovery Credit Applied',
    summary: `${label} shows recovery evidence from recent form and session blocks despite lingering weakness signals.`,
    evidence: [
      {
        label: 'Recovery credit',
        value: String(state.recoveryCredit),
      },
      {
        label: 'Lifecycle state',
        value: state.lifecycleState ?? 'unknown',
      },
    ],
    recommendationIds: [],
    weaknessIds: [],
    formStatus: state.formStatus,
    trendDirection: state.formTrend,
    score: Math.max(15, 50 - Math.round(state.recoveryCredit / 2)),
    generatedAt,
  }
}

/**
 * Reduce severity of conflicting declining insights when recovery evidence exists.
 */
export function reconcileCoachingInsights(input: {
  baseInsights: CoachingInsight[]
  categoryStates: ReconciledCategoryState[]
  referenceDate?: string
}): CoachingInsight[] {
  const generatedAt = input.referenceDate ?? new Date().toISOString()
  const stateByCategory = new Map(
    input.categoryStates.map((state) => [state.category, state])
  )

  const reconciled = input.baseInsights
    .map((insight) => {
      const state = stateByCategory.get(insight.category)
      if (!state) return insight

      if (
        insight.insightType === 'DECLINING_SKILL' &&
        (state.coachingAlignment === 'conflicted' ||
          state.coachingAlignment === 'recovering' ||
          state.lifecycleState === 'improving')
      ) {
        return {
          ...insight,
          priority: downgradePriority(insight.priority) as CoachingInsightPriority,
          score: Math.min(insight.score, 35),
          summary: `${insight.summary} Recent session evidence suggests recovery — severity reduced by reconciliation.`,
        } satisfies CoachingInsight
      }

      if (
        insight.insightType === 'CONSISTENCY_DECLINING' &&
        state.sessionEvidence !== 'none' &&
        state.recoveryCredit >= 45
      ) {
        return {
          ...insight,
          priority: 'low' as const,
          score: Math.min(insight.score, 30),
        } satisfies CoachingInsight
      }

      return insight
    })
    .filter((insight) => {
      const state = stateByCategory.get(insight.category)
      if (!state) return true

      return !(
        insight.insightType === 'DECLINING_SKILL' &&
        state.lifecycleState === 'improving' &&
        insight.priority === 'low' &&
        state.recoveryCredit >= 55
      )
    })

  for (const state of input.categoryStates) {
    const hasRecoveryInsight = reconciled.some(
      (insight) =>
        insight.category === state.category &&
        insight.insightType === 'RECOVERING_SKILL'
    )

    if (
      !hasRecoveryInsight &&
      (state.lifecycleState === 'improving' ||
        (state.coachingAlignment === 'recovering' && state.recoveryCredit >= 50))
    ) {
      reconciled.push(buildRecoveryInsight(state, generatedAt))
    }
  }

  return reconciled.sort((a, b) => b.score - a.score)
}
