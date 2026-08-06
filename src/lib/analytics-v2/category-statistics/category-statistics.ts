import type { ScenarioCategory } from '@/lib/analytics/classification'
import { computeCategoryTrendSummaries } from '@/lib/analytics/category-trends'
import type { CategoryTrendSummary, SessionRecord } from '@/lib/analytics/types'
import { computeTrendSummaries } from '@/lib/analytics/trends'
import { resolveCalendarReferenceDate } from '@/lib/logs'
import { evaluateAimTrainingPerformance } from '@/lib/performance'
import { evaluateAimTrainingSkill } from '@/lib/skill/adapters/aim'
import { skillResultToCategoryStatistics } from '@/lib/skill/legacy-shim'
import type { CategoryStatistics } from '@/lib/skill/types'

export type BuildCategoryStatisticsOptions = {
  referenceDate?: string
  categoryTrendSummaries?: CategoryTrendSummary[]
  habitId?: string
}

/**
 * @deprecated Use `evaluateAimTrainingSkill` + `SkillResult` — legacy shim.
 * Performance is evaluated in this shim only; Skill core consumes the contract.
 */
export function buildCategoryStatistics(
  sessions: SessionRecord[],
  options: BuildCategoryStatisticsOptions = {}
): CategoryStatistics[] {
  const referenceDate = resolveCalendarReferenceDate(options.referenceDate)
  const categoryTrendSummaries =
    options.categoryTrendSummaries ?? computeCategoryTrendSummaries(sessions)
  const trendSummaries = computeTrendSummaries(sessions)

  const habitPerformance = evaluateAimTrainingPerformance({
    habitId: options.habitId ?? 'legacy-shim',
    sessions,
    trendSummaries,
    categoryTrendSummaries,
    referenceDate,
  })

  const skillResult = evaluateAimTrainingSkill({
    habitId: options.habitId ?? 'legacy-shim',
    sessions,
    habitPerformance,
    categoryTrendSummaries,
    referenceDate,
  })

  return skillResultToCategoryStatistics(skillResult)
}
