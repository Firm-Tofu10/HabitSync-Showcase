import type { ScenarioCategory } from '@/lib/analytics/classification/types'

import type { CurrentFormOverviewItem } from '../current-form'
import type { StabilizedTrendMetadata } from '../trend-stabilization'
import type { CategoryTrendSummary } from '../types'
import type { WeaknessFinding } from '../weakness-findings'
import type { WeaknessLifecycleState } from '../weakness-lifecycle'
import type { CategorySessionEvidence, RecoveryCredit } from './types'

const CORE_CATEGORIES: ScenarioCategory[] = [
  'clicking',
  'tracking',
  'switching',
  'movement',
]

function getCoachingTrend(
  summaries: CategoryTrendSummary[],
  category: ScenarioCategory
): CategoryTrendSummary | undefined {
  return (
    summaries.find(
      (summary) => summary.category === category && summary.metricName === 'Score'
    ) ?? summaries.find((summary) => summary.category === category)
  )
}

function resolveSuggestedState(input: {
  creditScore: number
  hasActiveWeakness: boolean
  formSupport: boolean
  practiceSupport: boolean
  trendSupport: boolean
}): WeaknessLifecycleState {
  if (
    input.creditScore >= 70 &&
    input.practiceSupport &&
    (input.trendSupport || input.formSupport)
  ) {
    return input.hasActiveWeakness ? 'improving' : 'resolved'
  }

  if (
    input.creditScore >= 55 &&
    input.hasActiveWeakness &&
    (input.formSupport || input.practiceSupport)
  ) {
    return 'improving'
  }

  if (!input.hasActiveWeakness && input.creditScore >= 50 && input.trendSupport) {
    return 'resolved'
  }

  return 'active'
}

/**
 * Explicit recovery credit from form, recent blocks, and stabilized coaching trends.
 */
export function buildRecoveryCredits(input: {
  currentForm: CurrentFormOverviewItem[]
  sessionEvidence: CategorySessionEvidence[]
  coachingTrendSummaries: CategoryTrendSummary[]
  stabilizedMetadata: StabilizedTrendMetadata[]
  activeWeaknesses: WeaknessFinding[]
}): RecoveryCredit[] {
  const formByCategory = new Map(
    input.currentForm.map((item) => [item.category, item])
  )
  const evidenceByCategory = new Map(
    input.sessionEvidence.map((item) => [item.category, item])
  )
  const metadataByCategory = new Map(
    input.stabilizedMetadata.map((item) => [item.category, item])
  )
  const activeByCategory = new Map(
    input.activeWeaknesses.map((item) => [item.category, item])
  )

  return CORE_CATEGORIES.map((category) => {
    const form = formByCategory.get(category)
    const evidence = evidenceByCategory.get(category)
    const meta = metadataByCategory.get(category)
    const coachingTrend = getCoachingTrend(input.coachingTrendSummaries, category)
    const hasActiveWeakness = activeByCategory.has(category)

    let creditScore = 0
    const evidenceLines: string[] = []

    const formSupport =
      (form?.formStatus === 'RECOVERING' && form.trendDirection === 'improving') ||
      form?.formStatus === 'NEAR_PEAK' ||
      form?.formStatus === 'ABOVE_BASELINE'

    if (form?.formStatus === 'RECOVERING' && form.trendDirection === 'improving') {
      creditScore += 35
      evidenceLines.push('Current form is recovering with an improving trend.')
    } else if (form?.formStatus === 'NEAR_PEAK') {
      creditScore += 40
      evidenceLines.push('Current form is near recent peak levels.')
    } else if (form?.formStatus === 'ABOVE_BASELINE') {
      creditScore += 25
      evidenceLines.push('Current form is above baseline.')
    }

    const practiceSupport =
      (evidence?.positiveBlockCount ?? 0) > 0 &&
      (evidence?.daysSinceLastPractice ?? 99) <= 3

    if (practiceSupport) {
      creditScore += 30
      evidenceLines.push(
        `${evidence?.positiveBlockCount ?? 0} positive block(s) in the last few days.`
      )
    } else if ((evidence?.positiveBlockCount ?? 0) > 0) {
      creditScore += 15
      evidenceLines.push('Recent practice blocks show positive outcomes.')
    }

    if (evidence?.strongestOutcome === 'strong') {
      creditScore += 15
      evidenceLines.push('Strongest recent block outcome: strong.')
    }

    const trendSupport =
      coachingTrend?.trendDirection === 'improving' ||
      coachingTrend?.trendDirection === 'stable' ||
      meta?.coachingTrendDirection === 'improving' ||
      Boolean(meta?.suppressDecliningWeakness && meta.recentlyPracticed)

    if (meta?.coachingTrendDirection === 'improving') {
      creditScore += 20
      evidenceLines.push('Stabilized coaching trend is improving.')
    } else if (meta?.suppressDecliningWeakness && meta.recentlyPracticed) {
      creditScore += 25
      evidenceLines.push('Short-term decline suppressed after recent practice.')
    } else if (coachingTrend?.trendDirection === 'improving') {
      creditScore += 15
      evidenceLines.push('Coaching trend direction is improving.')
    }

    creditScore = Math.min(100, creditScore)

    return {
      category,
      creditScore,
      formSupport,
      practiceSupport,
      trendSupport,
      suggestedState: resolveSuggestedState({
        creditScore,
        hasActiveWeakness,
        formSupport,
        practiceSupport,
        trendSupport,
      }),
      evidence: evidenceLines,
    }
  })
}
