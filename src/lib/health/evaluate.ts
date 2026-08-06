import { componentRawScores } from './signals'
import {
  applyExpectationBaselineToScore,
  evaluateExpectationHealth,
  shouldSuppressRiskIndicators,
} from './expectation-health'
import type {
  HabitBehavioralSignals,
  HabitHealthResult,
  HealthEvaluationContext,
  HealthEvidence,
  HealthRiskIndicator,
  HealthScoreComponent,
  HealthState,
  HealthTrend,
  ConfidenceLevel,
} from './types'
import {
  HEALTH_COMPONENT_WEIGHTS,
  HEALTH_DAILY_DELTA_CAP,
  HEALTH_ENGINE_VERSION,
  NEW_HABIT_GRACE_DAYS,
} from './types'

function clamp100(value: number): number {
  return Math.round(Math.max(0, Math.min(100, value)))
}

function subtractDaysFrom(referenceDate: string, days: number): string {
  const date = new Date(`${referenceDate}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() - days)
  return date.toISOString().slice(0, 10)
}

function resolveConfidenceLevel(confidence: number): ConfidenceLevel {
  if (confidence >= 75) {
    return 'high'
  }
  if (confidence >= 55) {
    return 'moderate'
  }
  if (confidence >= 40) {
    return 'low'
  }
  return 'building'
}

function adjustSignalsForWeeklyExpectations(
  signals: HabitBehavioralSignals,
  useWeeklyCadence: boolean,
  activeThisWeek: boolean
): HabitBehavioralSignals {
  if (!useWeeklyCadence) {
    return signals
  }

  return {
    ...signals,
    frequencyAdherence: activeThisWeek
      ? Math.max(signals.frequencyAdherence, 0.7)
      : signals.frequencyAdherence,
    daysSinceLastPerformed:
      activeThisWeek && signals.daysSinceLastPerformed !== null
        ? Math.min(signals.daysSinceLastPerformed, 3)
        : signals.daysSinceLastPerformed,
  }
}

function resolveHealthState(score: number): HealthState {
  if (score >= 85) return 'THRIVING'
  if (score >= 70) return 'STABLE'
  if (score >= 50) return 'AT_RISK'
  if (score >= 30) return 'DECLINING'
  return 'CRITICAL'
}

function computeConfidence(
  signals: HabitBehavioralSignals,
  referenceDate: string
): number {
  const windowStart = subtractDaysFrom(referenceDate, 89)
  const performed90d = signals.performedDateKeys.filter(
    (date) => date >= windowStart && date <= referenceDate
  ).length

  if (signals.habitAgeDays < 7) {
    return clamp100(25 + performed90d * 5)
  }
  if (signals.habitAgeDays < NEW_HABIT_GRACE_DAYS) {
    return clamp100(40 + Math.min(performed90d, 10) * 4)
  }
  if (performed90d < 5) {
    return clamp100(35 + performed90d * 8)
  }
  if (performed90d < 15) {
    return clamp100(60 + (performed90d - 5) * 2)
  }
  return clamp100(80 + Math.min(performed90d - 15, 10))
}

function buildTrend(signals: HabitBehavioralSignals): HealthTrend {
  const delta = signals.completionRate30d - signals.completionRate90d
  if (signals.performedDateKeys.length < 3) {
    return {
      direction: 'insufficient_data',
      delta30d: 0,
      descriptionKey: 'health.trend.insufficient_data',
    }
  }
  if (delta > 0.08) {
    return {
      direction: 'improving',
      delta30d: Math.round(delta * 100),
      descriptionKey: 'health.trend.improving',
    }
  }
  if (delta < -0.08) {
    return {
      direction: 'declining',
      delta30d: Math.round(delta * 100),
      descriptionKey: 'health.trend.declining',
    }
  }
  return {
    direction: 'stable',
    delta30d: Math.round(delta * 100),
    descriptionKey: 'health.trend.stable',
  }
}

function buildRiskIndicators(
  signals: HabitBehavioralSignals,
  suppressLegacy: boolean
): HealthRiskIndicator[] {
  if (suppressLegacy) {
    return []
  }

  const indicators: HealthRiskIndicator[] = []

  if (signals.weeklyVolumeVariance > 0.6 || signals.interSessionGapVariance > 0.6) {
    indicators.push({
      id: 'ERRATIC_PATTERN',
      severity: 'warning',
      messageKey: 'health.risk.erratic_pattern',
      evidenceRefs: ['stability'],
    })
  }

  if (signals.daysSinceLastPerformed !== null && signals.daysSinceLastPerformed > 14) {
    indicators.push({
      id: 'EXTENDED_GAP',
      severity: 'critical',
      messageKey: 'health.risk.extended_gap',
      evidenceRefs: ['recency', 'recovery'],
    })
  }

  if (signals.recoveryPhase === 'disrupted') {
    indicators.push({
      id: 'ACTIVE_DISRUPTION',
      severity: 'warning',
      messageKey: 'health.risk.active_disruption',
      evidenceRefs: ['recovery'],
    })
  }

  if (signals.recoveryPhase === 'dormant') {
    indicators.push({
      id: 'DORMANT_PATTERN',
      severity: 'critical',
      messageKey: 'health.risk.dormant_pattern',
      evidenceRefs: ['recovery', 'recency'],
    })
  }

  return indicators
}

function applyRateLimit(
  rawScore: number,
  context: HealthEvaluationContext,
  signals: HabitBehavioralSignals
): number {
  if (signals.habitAgeDays < NEW_HABIT_GRACE_DAYS) {
    return rawScore
  }
  if (context.previousHealthScore == null) {
    return rawScore
  }
  const delta = rawScore - context.previousHealthScore
  if (Math.abs(delta) <= HEALTH_DAILY_DELTA_CAP) {
    return rawScore
  }
  return context.previousHealthScore + Math.sign(delta) * HEALTH_DAILY_DELTA_CAP
}

function buildEvidence(
  context: HealthEvaluationContext,
  signals: HabitBehavioralSignals,
  components: HealthScoreComponent[]
): HealthEvidence {
  return {
    evaluatedAt: context.referenceDate,
    components,
    inputsSummary: {
      completionRate7d: signals.completionRate7d,
      completionRate30d: signals.completionRate30d,
      completionRate90d: signals.completionRate90d,
      daysSinceLastPerformed: signals.daysSinceLastPerformed,
      recoveryPhase: signals.recoveryPhase,
      habitAgeDays: signals.habitAgeDays,
      performedDays90d: signals.performedDateKeys.filter(
        (date) => date >= subtractDaysFrom(context.referenceDate, 89)
      ).length,
    },
  }
}

/**
 * Deterministic Health evaluation engine (spec § Internal architecture).
 */
export function evaluateHabitHealth(
  context: HealthEvaluationContext,
  signals: HabitBehavioralSignals
): HabitHealthResult {
  const expectationEvaluation = context.expectationHealth
    ? evaluateExpectationHealth(
        context.expectationHealth,
        context.referenceDate,
        context.archetypeId
      )
    : undefined

  const activeThisWeek = (context.expectationHealth?.progressCount ?? 0) > 0
  const adjustedSignals = adjustSignalsForWeeklyExpectations(
    signals,
    expectationEvaluation?.useWeeklyCadence ?? false,
    activeThisWeek
  )

  const raw = componentRawScores(adjustedSignals)
  const weights = HEALTH_COMPONENT_WEIGHTS

  const components: HealthScoreComponent[] = [
    {
      id: 'consistency_90d',
      labelKey: 'health.component.long_term_consistency',
      weight: weights.longTermConsistency,
      rawValue: raw.longTermConsistency,
      weightedContribution: raw.longTermConsistency * weights.longTermConsistency,
      explanation: `Long-term attendance blend (90d rate ${Math.round(adjustedSignals.completionRate90d * 100)}%).`,
    },
    {
      id: 'stability',
      labelKey: 'health.component.stability',
      weight: weights.stability,
      rawValue: raw.stability,
      weightedContribution: raw.stability * weights.stability,
      explanation: `Pattern stability (gap variance ${Math.round(adjustedSignals.interSessionGapVariance * 100)}%, weekly volume variance ${Math.round(adjustedSignals.weeklyVolumeVariance * 100)}%).`,
    },
    {
      id: 'frequency_adherence',
      labelKey: 'health.component.frequency_adherence',
      weight: weights.frequencyAdherence,
      rawValue: raw.frequencyAdherence,
      weightedContribution: raw.frequencyAdherence * weights.frequencyAdherence,
      explanation: `30-day frequency adherence vs target (${Math.round(adjustedSignals.frequencyAdherence * 100)}%).`,
    },
    {
      id: 'recovery',
      labelKey: 'health.component.recovery',
      weight: weights.recovery,
      rawValue: raw.recovery,
      weightedContribution: raw.recovery * weights.recovery,
      explanation: `Recovery phase: ${adjustedSignals.recoveryPhase} (gap-based, not performance form).`,
    },
    {
      id: 'recency',
      labelKey: 'health.component.recency',
      weight: weights.recency,
      rawValue: raw.recency,
      weightedContribution: raw.recency * weights.recency,
      explanation:
        adjustedSignals.daysSinceLastPerformed === null
          ? 'No performed days recorded yet.'
          : `Last performed ${adjustedSignals.daysSinceLastPerformed} day(s) ago.`,
    },
  ]

  const behavioralScore = clamp100(
    components.reduce((sum, component) => sum + component.weightedContribution, 0)
  )

  const expectationAdjustedScore = expectationEvaluation
    ? applyExpectationBaselineToScore(behavioralScore, expectationEvaluation)
    : behavioralScore

  const healthScore = clamp100(
    applyRateLimit(expectationAdjustedScore, context, adjustedSignals)
  )
  const confidence = computeConfidence(adjustedSignals, context.referenceDate)
  const suppressLegacy = shouldSuppressRiskIndicators(expectationEvaluation ?? null)

  const evidence = buildEvidence(context, adjustedSignals, components)
  const previousHealthScore =
    context.previousHealthScore === undefined ? null : context.previousHealthScore
  evidence.inputsSummary.previousHealthScore = previousHealthScore
  if (expectationEvaluation) {
    evidence.inputsSummary.expectationState = expectationEvaluation.state
    evidence.inputsSummary.expectationProgress = expectationEvaluation.progressLabel
  }

  return {
    habitId: context.habitId,
    archetypeId: context.archetypeId,
    referenceDate: context.referenceDate,
    healthScore,
    healthState: resolveHealthState(healthScore),
    previousHealthScore,
    stability: raw.stability,
    trend: buildTrend(adjustedSignals),
    confidence,
    confidenceLevel: resolveConfidenceLevel(confidence),
    riskIndicators: buildRiskIndicators(adjustedSignals, suppressLegacy),
    evidence,
    expectationEvaluation,
    engineVersion: HEALTH_ENGINE_VERSION,
  }
}
