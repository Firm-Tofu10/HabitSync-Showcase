import type { CategorySkillRecord, SkillEvidence, SkillMetricComponent } from './types'

export function buildSkillEvidence(input: {
  records: CategorySkillRecord[]
  referenceDate: string
  archetypeId: string
}): SkillEvidence {
  const components: SkillMetricComponent[] = input.records.slice(0, 8).map((record) => ({
    id: `category:${record.category}`,
    labelKey: `${record.category} · ${record.metricName}`,
    rawValue: record.skillRating,
    explanation:
      record.skillRating !== null
        ? `Rating ${record.skillRating}; historical ${record.components.historical}% · form ${record.components.currentForm}% · confidence ${record.components.confidence}%`
        : 'Insufficient capability samples for rating',
  }))

  const confidence =
    input.records.length > 0
      ? Math.round(
          input.records.reduce((sum, record) => sum + record.confidence, 0) /
            input.records.length
        )
      : 0

  return {
    evaluatedAt: input.referenceDate,
    categoryCount: input.records.length,
    confidence,
    components,
    inputsSummary: {
      archetypeId: input.archetypeId,
      ratedCategories: input.records.filter((record) => record.skillRating !== null).length,
    },
  }
}
