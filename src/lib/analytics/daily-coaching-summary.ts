import { resolveCalendarReferenceDate } from '@/lib/logs'
import { formatScenarioCategoryLabel } from '@/lib/analytics/classification/format'
import type { ScenarioCategory } from '@/lib/analytics/classification/types'
import type { CoachNarrative } from './ai-coaching'
import type { CoachingInsight } from './coaching-insights'
import type { PerformanceRecord } from './current-form'
import type { EvaluationDashboard } from './evaluation-framework'
import type { PracticeRecommendation } from './practice-recommendations'
import type { SessionContextOverviewItem } from './session-context'
import type { StabilizedTrendMetadata } from './trend-stabilization'
import type { CurrentFormOverviewItem } from './current-form'
import type { WeaknessLifecycleRecord } from './weakness-lifecycle'
import type { PracticeGraceStatus } from './practice-grace'

export type DailyCoachingHighlight = {
  category: ScenarioCategory
  description: string
}

export type DailyCoachingSummary = {
  date: string
  primarySummary: string
  todaysWins: string[]
  todaysConcerns: string[]
  recommendedFocus: string
  notableImprovements: DailyCoachingHighlight[]
  notableRegressions: DailyCoachingHighlight[]
}

export type DailyCoachingSummaryInput = {
  referenceDate?: string
  coachingInsights: CoachingInsight[]
  recommendations: PracticeRecommendation[]
  currentForm: CurrentFormOverviewItem[]
  sessionContext: SessionContextOverviewItem[]
  evaluation: EvaluationDashboard
  weaknessLifecycle: WeaknessLifecycleRecord[]
  stabilizedMetadata: StabilizedTrendMetadata[]
  graceStatuses: PracticeGraceStatus[]
  coachNarratives: CoachNarrative[]
  categoryPerformanceRecords: PerformanceRecord[]
}

function label(category: ScenarioCategory): string {
  return formatScenarioCategoryLabel(category)
}

function buildWins(input: DailyCoachingSummaryInput): string[] {
  const wins: string[] = []

  for (const record of input.weaknessLifecycle) {
    if (record.state === 'resolved') {
      wins.push(`${label(record.category)} weakness resolved after recent practice.`)
    }
    if (record.state === 'improving') {
      wins.push(`${label(record.category)} weakness is improving with recent sessions.`)
    }
  }

  for (const form of input.currentForm) {
    if (form.formStatus === 'RECOVERING' && form.trendDirection === 'improving') {
      wins.push(`${label(form.category)} form is recovering (${form.metricName} trend improving).`)
    }
    if (form.formStatus === 'NEAR_PEAK') {
      wins.push(`${label(form.category)} is performing near recent peak levels.`)
    }
  }

  for (const meta of input.stabilizedMetadata) {
    if (meta.suppressDecliningWeakness && meta.recentlyPracticed) {
      wins.push(
        `${label(meta.category)} showed recovery after practice; short-term decline suppressed.`
      )
    }
  }

  if (input.evaluation.recommendationsFollowed > 0) {
    wins.push(
      `Follow-through detected on ${input.evaluation.recommendationsFollowed} recommendation(s).`
    )
  }

  if (input.evaluation.weaknessesResolved > 0) {
    wins.push(`${input.evaluation.weaknessesResolved} weakness(es) marked resolved.`)
  }

  return wins.slice(0, 5)
}

function buildConcerns(input: DailyCoachingSummaryInput): string[] {
  const concerns: string[] = []

  for (const insight of input.coachingInsights) {
    if (insight.priority !== 'high') continue
    if (insight.insightType === 'NEGLECTED_SKILL' || insight.insightType === 'DECLINING_SKILL') {
      concerns.push(`${label(insight.category)}: ${insight.summary}`)
    }
  }

  for (const form of input.currentForm) {
    if (form.formStatus === 'BELOW_BASELINE' && form.trendDirection === 'declining') {
      concerns.push(
        `${label(form.category)} performance is below your recent peak (declining trend) — Form, not Health.`
      )
    }
  }

  return concerns.slice(0, 4)
}

function buildImprovements(input: DailyCoachingSummaryInput): DailyCoachingHighlight[] {
  return input.stabilizedMetadata
    .filter(
      (meta) =>
        meta.coachingTrendDirection === 'improving' &&
        meta.rawTrendDirection !== meta.coachingTrendDirection
    )
    .map((meta) => ({
      category: meta.category,
      description: `${label(meta.category)} coaching trend improving (${meta.rationale})`,
    }))
}

function buildRegressions(input: DailyCoachingSummaryInput): DailyCoachingHighlight[] {
  return input.stabilizedMetadata
    .filter(
      (meta) =>
        meta.coachingTrendDirection === 'declining' &&
        !meta.suppressDecliningWeakness &&
        meta.confidence !== 'low'
    )
    .map((meta) => ({
      category: meta.category,
      description: `${label(meta.category)} coaching trend declining.`,
    }))
}

function buildRecommendedFocus(input: DailyCoachingSummaryInput): string {
  const topRec = input.recommendations[0]
  if (!topRec) {
    return 'Maintain consistent practice across core categories.'
  }

  const scenarios =
    topRec.suggestedScenarios.length > 0
      ? topRec.suggestedScenarios.slice(0, 2).join(', ')
      : label(topRec.category)

  return `${label(topRec.category)} — ${scenarios}`
}

function buildPrimarySummary(input: DailyCoachingSummaryInput): string {
  const wins = buildWins(input)
  const concerns = buildConcerns(input)
  const focus = buildRecommendedFocus(input)

  if (wins.length === 0 && concerns.length === 0) {
    return `Today's focus: ${focus}. Import more sessions to refine coaching signals.`
  }

  const winText =
    wins.length > 0 ? `Today's wins include ${wins[0].toLowerCase()}` : 'No major wins detected yet'
  const concernText =
    concerns.length > 0
      ? ` Primary concern: ${concerns[0]}`
      : ''

  return `${winText}.${concernText} Recommended focus: ${focus}.`
}

/**
 * Synthesize a single daily coaching summary from deterministic coaching outputs.
 */
export function generateDailyCoachingSummary(
  input: DailyCoachingSummaryInput
): DailyCoachingSummary {
  const date = resolveCalendarReferenceDate(input.referenceDate)

  return {
    date,
    primarySummary: buildPrimarySummary(input),
    todaysWins: buildWins(input),
    todaysConcerns: buildConcerns(input),
    recommendedFocus: buildRecommendedFocus(input),
    notableImprovements: buildImprovements(input),
    notableRegressions: buildRegressions(input),
  }
}
