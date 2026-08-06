import type { ActivityArchetypeId } from '@/lib/archetypes/types'
import type { MetricDirection, TrendDirection } from '@/lib/analytics/types'
import type { UserTimeSettings } from '@/lib/logs'

export const SKILL_ENGINE_VERSION = 'skill-v1'

export type SkillBalance = 'balanced' | 'specialized'

export type SkillRatingComponents = {
  historical: number
  currentForm: number
  confidence: number
}

export type SkillRating = {
  score: number
  confidence: number
  components: SkillRatingComponents
}

export type CategorySkillRecord = {
  category: string
  metricId: string
  metricName: string
  unit: string | null
  direction: MetricDirection

  skillRating: number | null
  confidence: number

  components: SkillRatingComponents

  weightedSessions: number
  weightedAverage: number | null
  bestValue: number | null
  historicalPercent: number | null
  currentFormPercent: number | null
  sampleCount: number
  trendDirection: TrendDirection | null
}

export type SkillEvaluationContext = {
  referenceDate: string
  habitId: string
  archetypeId: ActivityArchetypeId
  timeSettings?: UserTimeSettings
}

export type SkillCapabilityEvent = {
  performedDateKey: string
  scopeId: string
  scopeName: string
  attributionWeight: number
  metricId: string
  metricName: string
  unit: string | null
  direction: MetricDirection
  value: number
  logId?: string
}

export type CategoryFormPercentInput = {
  category: string
  currentFormPercent: number | null
}

export type CategoryTrendInput = {
  category: string
  trendDirection: TrendDirection
}

export type HabitSkillSignals = {
  capabilityEvents: SkillCapabilityEvent[]
  categoryFormPercents?: CategoryFormPercentInput[]
  categoryTrends?: CategoryTrendInput[]
}

export type SkillMetricComponent = {
  id: string
  labelKey: string
  rawValue: number | string | null
  explanation: string
}

export type SkillEvidence = {
  evaluatedAt: string
  categoryCount: number
  confidence: number
  components: SkillMetricComponent[]
  inputsSummary: Record<string, number | string | null>
}

export type SkillResult = {
  habitId: string
  archetypeId: ActivityArchetypeId
  referenceDate: string

  records: CategorySkillRecord[]
  dominantCategory: string | null
  balance: SkillBalance | null
  confidence: number

  evidence: SkillEvidence
  engineVersion: string
}

/** @deprecated Use CategorySkillRecord — kept for analytics-v2 shim compatibility. */
export type CategoryStatistics = Omit<
  CategorySkillRecord,
  'skillRating' | 'trendDirection'
> & {
  trend: TrendDirection | null
  skillRating: SkillRating | null
  /** @deprecated Legacy analytics-v2 field — not produced by Skill engine. */
  recentWeightedAverage?: number | null
}
