import { formatScenarioCategoryLabel } from '@/lib/analytics/classification/format'
import type { ScenarioCategory } from '@/lib/analytics/classification/types'
import type { PracticeRecommendation } from '@/lib/analytics/practice-recommendations'

import { getCategoryWarmupStats, type WarmupProfileV2 } from './warmup-profile-v2'

export type CategoryWarmupStatus = 'cold' | 'warming' | 'ready'

export type CategoryWarmupRecommendation = {
  category: ScenarioCategory
  status: CategoryWarmupStatus
  additionalRunsRecommended: number
  readyForGameplay: boolean
  message: string
}

export type AdaptiveWarmupPlan = {
  recommendations: CategoryWarmupRecommendation[]
  sequence: string[]
  readyForGameplay: boolean
  summary: string
}

export type AdaptiveWarmupInput = {
  warmupProfile: WarmupProfileV2
  recommendations: PracticeRecommendation[]
  priorityCategories?: ScenarioCategory[]
}

const CORE_CATEGORIES: ScenarioCategory[] = [
  'clicking',
  'tracking',
  'switching',
  'movement',
]

function classifyCategoryStatus(stats: {
  averageWarmupPercentage: number | null
  averageAttemptsBeforeReady: number | null
}): CategoryWarmupStatus {
  const warmupPct = stats.averageWarmupPercentage ?? 40
  if (warmupPct <= 25) return 'ready'
  if (warmupPct <= 45) return 'warming'
  return 'cold'
}

function additionalRunsForStatus(
  status: CategoryWarmupStatus,
  averageAttempts: number | null
): number {
  if (status === 'ready') return 0
  if (status === 'warming') return 1
  const base = Math.ceil(averageAttempts ?? 2)
  return Math.min(4, Math.max(2, base))
}

function buildCategoryMessage(
  category: ScenarioCategory,
  status: CategoryWarmupStatus,
  additionalRuns: number
): string {
  const name = formatScenarioCategoryLabel(category)
  if (status === 'ready') {
    return `${name} appears ready.`
  }
  if (status === 'warming') {
    return `${name} is warming up — ${additionalRuns} additional run(s) recommended.`
  }
  return `${name} appears cold — ${additionalRuns} additional run(s) recommended.`
}

/**
 * Adaptive warm-up recommendations from personal warm-up profile + existing recs.
 */
export function buildAdaptiveWarmupPlan(
  input: AdaptiveWarmupInput
): AdaptiveWarmupPlan {
  const categories =
    input.priorityCategories && input.priorityCategories.length > 0
      ? input.priorityCategories
      : CORE_CATEGORIES

  const recommendations: CategoryWarmupRecommendation[] = []

  for (const category of categories) {
    const stats = getCategoryWarmupStats(input.warmupProfile, category)
    const status = classifyCategoryStatus({
      averageWarmupPercentage: stats?.averageWarmupPercentage ?? null,
      averageAttemptsBeforeReady: stats?.averageAttemptsBeforeReady ?? null,
    })
    const additionalRuns = additionalRunsForStatus(
      status,
      stats?.averageAttemptsBeforeReady ?? null
    )

    recommendations.push({
      category,
      status,
      additionalRunsRecommended: additionalRuns,
      readyForGameplay: status === 'ready',
      message: buildCategoryMessage(category, status, additionalRuns),
    })
  }

  const recByCategory = new Map(
    input.recommendations.map((rec) => [rec.category, rec])
  )

  const sequence: string[] = []
  for (const rec of recommendations) {
    if (rec.additionalRunsRecommended === 0) continue
    const practiceRec = recByCategory.get(rec.category)
    const scenario =
      practiceRec?.suggestedScenarios[0] ??
      `${formatScenarioCategoryLabel(rec.category)} activation`
    for (let index = 0; index < rec.additionalRunsRecommended; index += 1) {
      sequence.push(scenario)
    }
  }

  const readyForGameplay = recommendations.every((rec) => rec.readyForGameplay)
  const coldCount = recommendations.filter((rec) => rec.status === 'cold').length

  const summary = readyForGameplay
    ? 'Core categories appear ready for gameplay.'
    : coldCount > 0
      ? `${coldCount} categor${coldCount === 1 ? 'y' : 'ies'} may need extra warm-up before playing.`
      : 'Finish light warm-up runs, then assess readiness again.'

  return {
    recommendations,
    sequence,
    readyForGameplay,
    summary,
  }
}
