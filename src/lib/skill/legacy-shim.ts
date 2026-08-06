import type { ScenarioCategory } from '@/lib/analytics/classification'
import type { CategoryStatistics, SkillRating, SkillResult } from './types'

/** @deprecated Use CategorySkillRecord — legacy analytics-v2 compatibility. */
export function skillResultToCategoryStatistics(
  result: SkillResult
): CategoryStatistics[] {
  return result.records.map((record) => {
    const { skillRating: ratingScore, ...rest } = record
    return {
      ...rest,
      category: record.category as ScenarioCategory,
      trend: record.trendDirection,
      skillRating:
        ratingScore !== null
          ? ({
              score: ratingScore,
              confidence: record.confidence,
              components: record.components,
            } satisfies SkillRating)
          : null,
    }
  })
}
