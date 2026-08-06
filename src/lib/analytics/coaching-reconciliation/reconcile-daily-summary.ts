import { resolveCalendarReferenceDate } from '@/lib/logs'
import { formatScenarioCategoryLabel } from '@/lib/analytics/classification/format'

import type { CoachNarrative } from '../ai-coaching'
import type { CoachingInsight } from '../coaching-insights'
import type { PerformanceRecord } from '../current-form'
import type {
  DailyCoachingHighlight,
  DailyCoachingSummary,
} from '../daily-coaching-summary'
import type { EvaluationDashboard } from '../evaluation-framework'
import type { PracticeGraceStatus } from '../practice-grace'
import type { PracticeRecommendation } from '../practice-recommendations'
import type { SessionContextOverviewItem } from '../session-context'
import type { StabilizedTrendMetadata } from '../trend-stabilization'
import type { CurrentFormOverviewItem } from '../current-form'
import type { WeaknessLifecycleRecord } from '../weakness-lifecycle'
import type { ReconciledCategoryState } from './types'

function label(category: ReconciledCategoryState['category']): string {
  return formatScenarioCategoryLabel(category)
}

function buildAlignedWins(states: ReconciledCategoryState[]): string[] {
  const wins: string[] = []

  for (const state of states) {
    if (state.lifecycleState === 'resolved') {
      wins.push(`${label(state.category)} weakness resolved after recent practice.`)
    }
    if (state.lifecycleState === 'improving') {
      wins.push(`${label(state.category)} weakness is improving with recent sessions.`)
    }
    if (
      state.formStatus === 'RECOVERING' &&
      state.formTrend === 'improving' &&
      state.coachingAlignment !== 'aligned'
    ) {
      wins.push(`${label(state.category)} form is recovering with improving trend.`)
    }
    if (state.narrativeHint === 'consolidation' && state.sessionEvidence !== 'none') {
      wins.push(
        `${label(state.category)} produced positive session blocks — consolidate recent gains.`
      )
    }
    if (state.formStatus === 'NEAR_PEAK') {
      wins.push(`${label(state.category)} is performing near recent peak levels.`)
    }
  }

  return [...new Set(wins)].slice(0, 5)
}

function buildAlignedConcerns(
  states: ReconciledCategoryState[],
  insights: CoachingInsight[]
): string[] {
  const winCategories = new Set(
    states
      .filter(
        (state) =>
          state.lifecycleState === 'improving' ||
          state.lifecycleState === 'resolved' ||
          state.narrativeHint === 'consolidation' ||
          (state.formStatus === 'RECOVERING' && state.formTrend === 'improving')
      )
      .map((state) => state.category)
  )

  const concerns: string[] = []

  for (const insight of insights) {
    if (winCategories.has(insight.category)) continue
    if (insight.priority !== 'high') continue
    if (
      insight.insightType === 'NEGLECTED_SKILL' ||
      insight.insightType === 'DECLINING_SKILL'
    ) {
      concerns.push(`${label(insight.category)}: ${insight.summary}`)
    }
  }

  for (const state of states) {
    if (winCategories.has(state.category)) continue
    if (
      state.formStatus === 'BELOW_BASELINE' &&
      state.formTrend === 'declining' &&
      state.sessionEvidence === 'none'
    ) {
      concerns.push(
        `${label(state.category)} performance is below your recent peak (declining trend) — Form, not Health.`
      )
    }
  }

  return [...new Set(concerns)].slice(0, 4)
}

/**
 * Compact focus line from an already-produced recommendation list.
 * Does not generate recommendations — presentation formatting only.
 */
export function formatRecommendedFocus(
  recommendations: PracticeRecommendation[]
): string {
  const topRec = recommendations[0]
  if (!topRec) {
    return 'Maintain consistent practice across core categories.'
  }

  const scenarios =
    topRec.suggestedScenarios.length > 0
      ? topRec.suggestedScenarios.slice(0, 2).join(', ')
      : label(topRec.category)

  return `${label(topRec.category)} — ${scenarios}`
}

function buildImprovements(
  metadata: StabilizedTrendMetadata[],
  states: ReconciledCategoryState[]
): DailyCoachingHighlight[] {
  const improvingStates = new Set(
    states
      .filter(
        (state) =>
          state.lifecycleState === 'improving' ||
          state.narrativeHint === 'consolidation' ||
          state.narrativeHint === 'recovery'
      )
      .map((state) => state.category)
  )

  return metadata
    .filter(
      (meta) =>
        improvingStates.has(meta.category) &&
        meta.coachingTrendDirection === 'improving'
    )
    .map((meta) => ({
      category: meta.category,
      description: `${label(meta.category)} coaching trend improving (${meta.rationale}).`,
    }))
}

function buildRegressions(
  metadata: StabilizedTrendMetadata[],
  states: ReconciledCategoryState[]
): DailyCoachingHighlight[] {
  const recoveringCategories = new Set(
    states
      .filter(
        (state) =>
          state.lifecycleState === 'improving' ||
          state.narrativeHint === 'consolidation' ||
          state.coachingAlignment === 'recovering'
      )
      .map((state) => state.category)
  )

  return metadata
    .filter(
      (meta) =>
        meta.coachingTrendDirection === 'declining' &&
        !meta.suppressDecliningWeakness &&
        meta.confidence !== 'low' &&
        !recoveringCategories.has(meta.category)
    )
    .map((meta) => ({
      category: meta.category,
      description: `${label(meta.category)} coaching trend declining.`,
    }))
}

export type ReconciledDailySummaryInput = {
  referenceDate?: string
  categoryStates: ReconciledCategoryState[]
  recommendations: PracticeRecommendation[]
  insights: CoachingInsight[]
  evaluation: EvaluationDashboard
  stabilizedMetadata: StabilizedTrendMetadata[]
  weaknessLifecycle: WeaknessLifecycleRecord[]
  currentForm: CurrentFormOverviewItem[]
  sessionContext: SessionContextOverviewItem[]
  graceStatuses: PracticeGraceStatus[]
  coachNarratives: CoachNarrative[]
  categoryPerformanceRecords: PerformanceRecord[]
}

/**
 * Build a daily summary whose wins and concerns share the same reconciled category state.
 */
export function generateReconciledDailyCoachingSummary(
  input: ReconciledDailySummaryInput
): DailyCoachingSummary {
  const date = resolveCalendarReferenceDate(input.referenceDate)
  const wins = buildAlignedWins(input.categoryStates)
  const concerns = buildAlignedConcerns(input.categoryStates, input.insights)
  const recommendedFocus = formatRecommendedFocus(input.recommendations)

  const winText =
    wins.length > 0 ? `Today's wins include ${wins[0]!.toLowerCase()}` : 'No major wins detected yet'
  const concernText =
    concerns.length > 0 ? ` Primary concern: ${concerns[0]}` : ''

  return {
    date,
    primarySummary: `${winText}.${concernText} Recommended focus: ${recommendedFocus}.`,
    todaysWins: wins,
    todaysConcerns: concerns,
    recommendedFocus,
    notableImprovements: buildImprovements(input.stabilizedMetadata, input.categoryStates),
    notableRegressions: buildRegressions(input.stabilizedMetadata, input.categoryStates),
  }
}
