import type { CoachNarrative } from '@/lib/analytics/ai-coaching'
import { formatScenarioCategoryLabel } from '@/lib/analytics/classification/format'
import type { CoachingInsight } from '@/lib/analytics/coaching-insights'
import { formatSuggestedVolume } from '@/lib/analytics/coaching-prescription'
import type { EvaluationDashboard } from '@/lib/analytics/evaluation-framework'
import type { PracticeRecommendation } from '@/lib/analytics/practice-recommendations'
import type { CoachingResult } from '@/lib/coaching/types'
import { buildCurrentFormOverviewSummary } from '@/lib/performance'
import type { ReadinessResult } from '@/lib/readiness'
import type {
  IntentPlan,
  IntentPlanAction,
  IntentPlanVolume,
} from '@/lib/training-intent/intent-planning'
import type {
  ReadinessConfidence,
  ReadinessProfile,
  TrainingIntent,
} from '@/lib/training-intent/types'

import type { HabitPlatformSummary } from './platform-analytics'

export function extractPracticeRecommendations(
  coaching: CoachingResult
): PracticeRecommendation[] {
  return coaching.prescription.prescribedRecommendations.map(
    (entry) => entry.recommendation
  )
}

const INTENT_HEADLINE: Record<TrainingIntent, string> = {
  WARMUP: 'Prepare for immediate gameplay',
  IMPROVE: 'Build long-term skill improvement',
  MAINTAIN: 'Preserve skill with minimum effective practice',
  INTENSIVE: 'Maximize improvement with expanded practice',
}

function presentIntentVolume(intent: TrainingIntent): IntentPlanVolume {
  switch (intent) {
    case 'WARMUP':
    case 'MAINTAIN':
      return 'minimal'
    case 'INTENSIVE':
      return 'expanded'
    case 'IMPROVE':
    default:
      return 'moderate'
  }
}

function presentIntentPlanWarnings(readiness: ReadinessProfile): string[] {
  const warnings: string[] = []
  if (readiness.state === 'FATIGUED') {
    warnings.push('Fatigue detected — consider lighter volume or rest first.')
  } else if (readiness.state === 'COLD') {
    warnings.push('Readiness is cold — build volume gradually.')
  }
  if (readiness.score < 50) {
    warnings.push('Low readiness score — monitor fatigue and stop if quality drops.')
  }
  return warnings
}

/**
 * Present the Intent Plan UI from canonical CoachingResult prescription.
 * Does not re-plan recommendations — maps prescribed actions already produced
 * by the Aim coaching pipeline (intent translation + readiness gates).
 */
export function presentIntentPlanFromCoaching(input: {
  coaching: CoachingResult
  intent: TrainingIntent
  readiness: ReadinessProfile
}): IntentPlan {
  const { coaching, intent, readiness } = input
  const entries = coaching.prescription.prescribedRecommendations
  const actions: IntentPlanAction[] = entries.map((entry, index) => {
    const rec = entry.recommendation
    const primary = entry.prescriptions[0]
    const scenarioLine =
      primary?.scenario ??
      rec.suggestedScenarios[0] ??
      rec.reason
    const volume = primary ? ` (${formatSuggestedVolume(primary)})` : ''
    return {
      actionId: `coaching:${rec.category}:${index}`,
      label: `Train ${formatScenarioCategoryLabel(rec.category)}`,
      description: `${scenarioLine}${volume}`,
      priority: rec.priority || index + 1,
    }
  })

  const recommendedAction =
    coaching.dailySummary.recommendedFocus ||
    (actions[0]
      ? `Focus on ${actions[0].label.replace(/^Train /, '')}: ${actions[0].description}`
      : 'Import more sessions to refine coaching priorities.')

  return {
    intent,
    headline: INTENT_HEADLINE[intent],
    recommendedAction,
    actions:
      actions.length > 0
        ? actions
        : [
            {
              actionId: 'coaching:empty',
              label: 'Build coaching history',
              description: 'Import sessions so CoachingResult can prescribe focus.',
              priority: 1,
            },
          ],
    estimatedVolume: presentIntentVolume(intent),
    focusCategories: entries.map((entry) => entry.recommendation.category),
    warnings: presentIntentPlanWarnings(readiness),
  }
}

/**
 * Human labels for readiness evidence chips. ReadinessSnapshot parses evidence
 * lines as `Label: value` (see toMetric); engine explanations are prose and
 * must not be forwarded verbatim.
 */
const READINESS_EVIDENCE_CHIP_LABEL: Record<string, string> = {
  attendance_30d: '30-day attendance',
  long_term_consistency: 'Long-term consistency',
  health_state: 'Health state',
  dominant_form: 'Dominant form state',
  training_intent: 'Training intent',
  expectation_window: 'Expectation window',
}

function presentReadinessEvidenceValue(
  componentId: string,
  rawValue: number | string | null
): string {
  if (rawValue === null || rawValue === undefined) {
    return 'unknown'
  }
  if (componentId === 'attendance_30d' && typeof rawValue === 'number') {
    return `${rawValue}%`
  }
  if (typeof rawValue === 'string') {
    return rawValue.replace(/_/g, ' ')
  }
  return String(rawValue)
}

/**
 * Format one evidence component for Overview metric chips.
 * Skips the composed readiness score — the gauge already displays it.
 */
function presentReadinessEvidenceLine(component: {
  id: string
  rawValue: number | string | null
}): string | null {
  if (component.id === 'readiness_score') {
    return null
  }
  const label =
    READINESS_EVIDENCE_CHIP_LABEL[component.id] ??
    component.id.replace(/_/g, ' ')
  const value = presentReadinessEvidenceValue(component.id, component.rawValue)
  return `${label}: ${value}`
}

/**
 * Presentation adapter: map canonical `habitReadiness` into the Overview UI shape.
 * Does not recalculate readiness — score/state come from the Readiness Engine only.
 */
export function presentHabitReadinessProfile(
  readiness: ReadinessResult
): ReadinessProfile {
  return {
    state: readiness.readinessState,
    score: readiness.readinessScore,
    confidence: presentReadinessConfidenceBand(readiness.confidence),
    evidence: readiness.evidence.components
      .map(presentReadinessEvidenceLine)
      .filter((line): line is string => line !== null),
    referenceDate: readiness.referenceDate,
  }
}

function presentReadinessConfidenceBand(confidence: number): ReadinessConfidence {
  if (confidence >= 80) return 'high'
  if (confidence >= 50) return 'medium'
  return 'low'
}

export function presentCoachingInsights(coaching: CoachingResult): CoachingInsight[] {
  return coaching.insights
}

export function presentCoachNarratives(coaching: CoachingResult): CoachNarrative[] {
  return coaching.narratives
}

export function presentEvaluationDashboard(
  coaching: CoachingResult
): EvaluationDashboard | null {
  return coaching.evaluationDashboard ?? null
}

export function presentCurrentFormFromPlatform(summary: HabitPlatformSummary) {
  return buildCurrentFormOverviewSummary(summary.habitPerformance.categoryRecords)
}
