import { buildCoachingExplainabilityPlan } from '@/lib/analytics/coaching-explainability'
import {
  applyCoachingReconciliation,
  buildCoachingReconciliationContext,
  formatRecommendedFocus,
} from '@/lib/analytics/coaching-reconciliation'
import { buildCoachingPrescriptionPlan } from '@/lib/analytics/coaching-prescription'
import { generateCoachingInsights } from '@/lib/analytics/coaching-insights'
import { buildCurrentFormOverviewSummary } from '@/lib/analytics/current-form'
import { evaluateCoaching as evaluateCoachingEffectiveness } from '@/lib/analytics/evaluation-framework'
import {
  applyGraceToRecommendations,
  buildPracticeGraceStatuses,
} from '@/lib/analytics/practice-grace'
import { generatePracticeRecommendations } from '@/lib/analytics/practice-recommendations'
import { applyScenarioSelection } from '@/lib/analytics/scenario-selection'
import { buildScenarioIntelligenceFromTranslation } from '@/lib/analytics/scenario-intelligence'
import {
  buildSessionContextAnalytics,
  type SessionContextOverviewItem,
} from '@/lib/analytics/session-context'
import { buildCoachingTrendSummaries } from '@/lib/analytics/trend-stabilization'
import { translateRecommendationsForIntent } from '@/lib/training-intent/translation'
import { detectCategoryWeaknesses } from '@/lib/analytics/weakness-findings'
import { buildWeaknessLifecycle } from '@/lib/analytics/weakness-lifecycle'
import {
  buildCategoryActivitySummaries,
} from '@/lib/analytics/category-trends'
import { buildCategoryHealthSnapshots } from '@/lib/analytics/weakness-detection'
import type { CategoryTrendSummary, LogDisplayRecord, SessionRecord } from '@/lib/analytics/types'

import { applyReadinessGates } from '../readiness-gates'
import type { CoachingEffectivenessSummary, CoachingResult, HabitCoachingSignals } from '../types'

export type AimCoachingPipelineInput = {
  habitId: string
  referenceDate: string
  signals: HabitCoachingSignals
  categoryTrendSummaries: CategoryTrendSummary[]
  logs: LogDisplayRecord[]
  sessions: SessionRecord[]
}

function mapEffectivenessSummary(
  dashboard: ReturnType<typeof evaluateCoachingEffectiveness>
): CoachingEffectivenessSummary {
  return {
    score: dashboard.coachingEffectiveness.score,
    followThroughRate: dashboard.coachingEffectiveness.followThroughRate,
    weaknessResolutionRate: dashboard.coachingEffectiveness.weaknessResolutionRate,
    averageImprovementPercent: dashboard.averageImprovementPercent,
  }
}

export function runAimCoachingPipeline(
  input: AimCoachingPipelineInput
): Pick<
  CoachingResult,
  | 'prescription'
  | 'prioritizedFindings'
  | 'dailySummary'
  | 'explainability'
  | 'effectiveness'
  | 'insights'
  | 'narratives'
  | 'evaluationDashboard'
> {
  const { signals, logs, sessions, categoryTrendSummaries, referenceDate } = input
  const coachingTrendContext = buildCoachingTrendSummaries({
    rawSummaries: categoryTrendSummaries,
    logs,
  })

  const weaknessFindings = detectCategoryWeaknesses(coachingTrendContext.summaries)
  const practiceGraceStatuses = buildPracticeGraceStatuses({ logs })
  const baseRecommendations = applyGraceToRecommendations({
    recommendations: generatePracticeRecommendations({
      weaknessFindings,
      logs,
    }),
    graceStatuses: practiceGraceStatuses,
    activeWeaknesses: weaknessFindings,
  })

  const currentFormSummary = buildCurrentFormOverviewSummary(
    signals.performance.categoryRecords
  )
  const sessionContextAnalytics = buildSessionContextAnalytics(sessions)
  const sessionContextOverview: SessionContextOverviewItem[] =
    sessionContextAnalytics.overviewItems

  const baseWeaknessLifecycle = buildWeaknessLifecycle({
    activeWeaknesses: weaknessFindings,
    coachingTrendSummaries: coachingTrendContext.summaries,
    rawTrendSummaries: categoryTrendSummaries,
    stabilizedMetadata: coachingTrendContext.metadata,
    logs,
    referenceDate,
  })

  const reconciliationContext = buildCoachingReconciliationContext({
    weaknessFindings,
    baseLifecycle: baseWeaknessLifecycle,
    currentForm: currentFormSummary,
    practiceBlocks: sessionContextAnalytics.practiceBlocks,
    coachingTrendSummaries: coachingTrendContext.summaries,
    stabilizedMetadata: coachingTrendContext.metadata,
    logs,
    referenceDate,
  })

  const coachingInsights = generateCoachingInsights({
    weaknessFindings,
    recommendations: baseRecommendations,
    categoryPerformanceRecords: signals.performance.categoryRecords,
    categorySessionContextSignals: sessionContextAnalytics.categorySignals,
    categoryHealthSnapshots: buildCategoryHealthSnapshots(
      buildCategoryActivitySummaries(coachingTrendContext.summaries)
    ),
    weaknessLifecycle: reconciliationContext.lifecycle,
  })

  const evaluationDashboard = evaluateCoachingEffectiveness({
    logs,
    recommendations: baseRecommendations,
    weaknesses: weaknessFindings,
    coachingInsights,
    categoryTrendSummaries,
    coachingTrendSummaries: coachingTrendContext.summaries,
    weaknessLifecycle: reconciliationContext.lifecycle,
    stabilizedMetadata: coachingTrendContext.metadata,
    graceStatuses: practiceGraceStatuses,
    referenceDate,
  })

  const reconciledCoaching = applyCoachingReconciliation({
    weaknessFindings,
    baseLifecycle: baseWeaknessLifecycle,
    currentForm: currentFormSummary,
    practiceBlocks: sessionContextAnalytics.practiceBlocks,
    coachingTrendSummaries: coachingTrendContext.summaries,
    stabilizedMetadata: coachingTrendContext.metadata,
    logs,
    baseRecommendations,
    baseInsights: coachingInsights,
    evaluationDashboard,
    sessionContext: sessionContextOverview,
    graceStatuses: practiceGraceStatuses,
    categoryPerformanceRecords: signals.performance.categoryRecords,
    context: reconciliationContext,
    referenceDate,
  })

  const recommendationTranslationPlan = translateRecommendationsForIntent({
    intent: signals.trainingIntent.intent,
    recommendations: reconciledCoaching.recommendations,
  })

  const scenarioIntelligenceContext = buildScenarioIntelligenceFromTranslation(
    recommendationTranslationPlan
  )

  const scenarioSelectionPlan = applyScenarioSelection({
    translationPlan: recommendationTranslationPlan,
    intelligenceContext: scenarioIntelligenceContext,
    logs,
  })

  const prescription = applyReadinessGates(
    buildCoachingPrescriptionPlan(scenarioSelectionPlan),
    signals.readiness
  )

  const explainability = buildCoachingExplainabilityPlan({
    intent: signals.trainingIntent.intent,
    selectionPlan: scenarioSelectionPlan,
    prescriptionPlan: prescription,
  })

  // Align compact focus with the same intent-aware prescription Overview uses.
  // Does not regenerate recommendations — formats the canonical prescribed list.
  const prescribedRecommendations = prescription.prescribedRecommendations.map(
    (entry) => entry.recommendation
  )
  const recommendedFocus = formatRecommendedFocus(prescribedRecommendations)
  const baseDailySummary = reconciledCoaching.dailySummary
  const winText =
    baseDailySummary.todaysWins.length > 0
      ? `Today's wins include ${baseDailySummary.todaysWins[0]!.toLowerCase()}`
      : 'No major wins detected yet'
  const concernText =
    baseDailySummary.todaysConcerns.length > 0
      ? ` Primary concern: ${baseDailySummary.todaysConcerns[0]}`
      : ''

  return {
    prescription,
    prioritizedFindings: [...weaknessFindings].sort(
      (a, b) => a.priority - b.priority
    ),
    dailySummary: {
      ...baseDailySummary,
      recommendedFocus,
      primarySummary: `${winText}.${concernText} Recommended focus: ${recommendedFocus}.`,
    },
    explainability,
    effectiveness: mapEffectivenessSummary(evaluationDashboard),
    insights: reconciledCoaching.insights,
    narratives: reconciledCoaching.narratives,
    evaluationDashboard,
  }
}
