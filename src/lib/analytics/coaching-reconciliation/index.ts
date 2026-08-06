import { resolveCalendarReferenceDate } from '@/lib/logs'
import { generateCoachNarratives } from '../ai-coaching'
import { buildRecoveryCredits } from './recovery-credit'
import { reconcileCoachingInsights } from './reconcile-insights'
import { reconcilePracticeRecommendations } from './reconcile-recommendations'
import { generateReconciledDailyCoachingSummary } from './reconcile-daily-summary'
import {
  buildReconciledCategoryStates,
  reconcileWeaknessLifecycle,
} from './reconcile-lifecycle'
import { reconcileCoachNarratives } from './reconcile-narratives'
import { buildCategorySessionEvidence } from './session-evidence'
import type {
  CoachingReconciliationInput,
  ReconciledCoachingOutput,
} from './types'

export type CoachingReconciliationContext = {
  lifecycle: ReconciledCoachingOutput['lifecycle']
  categoryStates: ReconciledCoachingOutput['categoryStates']
  recoveryCredits: ReconciledCoachingOutput['recoveryCredits']
  sessionEvidence: ReconciledCoachingOutput['sessionEvidence']
}

/**
 * Derive recovery credit and reconciled lifecycle without altering base analytics.
 */
export function buildCoachingReconciliationContext(input: {
  weaknessFindings: CoachingReconciliationInput['weaknessFindings']
  baseLifecycle: CoachingReconciliationInput['baseLifecycle']
  currentForm: CoachingReconciliationInput['currentForm']
  practiceBlocks: CoachingReconciliationInput['practiceBlocks']
  coachingTrendSummaries: CoachingReconciliationInput['coachingTrendSummaries']
  stabilizedMetadata: CoachingReconciliationInput['stabilizedMetadata']
  logs: CoachingReconciliationInput['logs']
  referenceDate?: string
  recentEvidenceLookbackDays?: number
}): CoachingReconciliationContext {
  const referenceDate =
    resolveCalendarReferenceDate(input.referenceDate)

  const sessionEvidence = buildCategorySessionEvidence({
    practiceBlocks: input.practiceBlocks,
    logs: input.logs,
    referenceDate,
    lookbackDays: input.recentEvidenceLookbackDays,
  })

  const recoveryCredits = buildRecoveryCredits({
    currentForm: input.currentForm,
    sessionEvidence,
    coachingTrendSummaries: input.coachingTrendSummaries,
    stabilizedMetadata: input.stabilizedMetadata,
    activeWeaknesses: input.weaknessFindings,
  })

  const lifecycle = reconcileWeaknessLifecycle({
    baseLifecycle: input.baseLifecycle,
    recoveryCredits,
    activeWeaknesses: input.weaknessFindings,
    referenceDate,
  })

  const categoryStates = buildReconciledCategoryStates({
    currentForm: input.currentForm,
    sessionEvidence,
    recoveryCredits,
    lifecycle,
    activeWeaknesses: input.weaknessFindings,
  })

  return {
    lifecycle,
    categoryStates,
    recoveryCredits,
    sessionEvidence,
  }
}

export type ApplyCoachingReconciliationInput = CoachingReconciliationInput & {
  context: CoachingReconciliationContext
}

/**
 * Apply coaching-only reconciliation across lifecycle, insights, recommendations,
 * daily summary, and AI narratives.
 */
export function applyCoachingReconciliation(
  input: ApplyCoachingReconciliationInput
): ReconciledCoachingOutput {
  const referenceDate =
    resolveCalendarReferenceDate(input.referenceDate)

  const insights = reconcileCoachingInsights({
    baseInsights: input.baseInsights,
    categoryStates: input.context.categoryStates,
    referenceDate,
  })

  const recommendations = reconcilePracticeRecommendations({
    baseRecommendations: input.baseRecommendations,
    categoryStates: input.context.categoryStates,
    logs: input.logs,
    referenceDate,
  })

  const baseNarratives = generateCoachNarratives({
    insights,
    recommendations,
    evaluationDashboard: input.evaluationDashboard,
    referenceDate,
  })

  const narratives = reconcileCoachNarratives({
    baseNarratives,
    categoryStates: input.context.categoryStates,
    recommendations,
    insights,
    referenceDate,
  })

  const dailySummary = generateReconciledDailyCoachingSummary({
    referenceDate,
    categoryStates: input.context.categoryStates,
    recommendations,
    insights,
    evaluation: input.evaluationDashboard,
    stabilizedMetadata: input.stabilizedMetadata,
    weaknessLifecycle: input.context.lifecycle,
    currentForm: input.currentForm,
    sessionContext: input.sessionContext,
    graceStatuses: input.graceStatuses,
    coachNarratives: narratives,
    categoryPerformanceRecords: input.categoryPerformanceRecords,
  })

  return {
    categoryStates: input.context.categoryStates,
    lifecycle: input.context.lifecycle,
    recommendations,
    insights,
    dailySummary,
    narratives,
    recoveryCredits: input.context.recoveryCredits,
    sessionEvidence: input.context.sessionEvidence,
  }
}
export type {
  CategorySessionEvidence,
  CoachingAlignment,
  CoachingReconciliationInput,
  NarrativeHint,
  RecoveryCredit,
  ReconciledCategoryState,
  ReconciledCoachingOutput,
  SessionEvidenceStrength,
} from './types'

export { buildCategorySessionEvidence, isPositivePracticeBlock } from './session-evidence'
export { buildRecoveryCredits } from './recovery-credit'
export {
  buildReconciledCategoryStates,
  reconcileWeaknessLifecycle,
} from './reconcile-lifecycle'
export { reconcilePracticeRecommendations } from './reconcile-recommendations'
export { reconcileCoachingInsights } from './reconcile-insights'
export { generateReconciledDailyCoachingSummary, formatRecommendedFocus } from './reconcile-daily-summary'
export { reconcileCoachNarratives } from './reconcile-narratives'
