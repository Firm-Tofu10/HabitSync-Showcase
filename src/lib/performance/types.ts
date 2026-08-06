import type { ActivityArchetypeId } from '@/lib/archetypes/types'
import type { ScenarioCategory } from '@/lib/analytics/classification/types'
import type { MetricDirection, TrendDirection } from '@/lib/analytics/types'
import type { UserTimeSettings } from '@/lib/logs'

export const PERFORMANCE_ENGINE_VERSION = 'performance-v1'

export type ScopeType = 'scenario' | 'category' | 'habit'

/** Coaching-ready performance state — no message text. */
export type FormStatus =
  | 'NEAR_PEAK'
  | 'ABOVE_BASELINE'
  | 'STABLE'
  | 'RECOVERING'
  | 'BELOW_BASELINE'

/** Spec alias — same shape as PerformanceRecord. */
export type PerformanceMetricRecord = PerformanceRecord

/**
 * Unified performance record for scenario, category, or habit scope.
 * Career / Recent / Current Form are computed together for gap and status analysis.
 */
export type PerformanceRecord = {
  scopeType: ScopeType
  scopeId: string
  scopeName: string
  metricId: string
  metricName: string
  unit: string | null
  direction: MetricDirection
  careerBest: number | null
  recentBest: number | null
  currentForm: number | null
  trendDirection: TrendDirection | null
  lastUpdated: string | null
  gapVsCareerPercent: number | null
  gapVsRecentPercent: number | null
  formStatus: FormStatus | null
}

export type PerformanceRecordGroup = {
  scopeId: string
  scopeName: string
  records: PerformanceRecord[]
}

export type PerformanceOverviewItem = {
  category: string
  scopeName: string
  metricName: string
  percentOfRecentPeak: number | null
  formStatus: FormStatus | null
  trendDirection: TrendDirection | null
}

/** @deprecated Use PerformanceOverviewItem — kept for Aim coaching pipeline compatibility. */
export type CurrentFormOverviewItem = PerformanceOverviewItem & {
  category: ScenarioCategory
}

export type CategoryFormFlag =
  | 'improving'
  | 'declining'
  | 'stable'
  | 'neglected'
  | 'low_volume'
  | 'insufficient_data'

export type CategoryFormSnapshot = {
  category: string
  flags: CategoryFormFlag[]
  sessionSampleCount: number
  scenarioCount: number
  lastSessionDate: string | null
  primaryTrendDirection: TrendDirection
}

export type PerformanceEvaluationContext = {
  referenceDate: string
  habitId: string
  archetypeId: ActivityArchetypeId
  timeSettings?: UserTimeSettings
}

export type PerformanceExecutionEvent = {
  performedDateKey: string
  scopeType: ScopeType
  scopeId: string
  scopeName: string
  metricId: string
  metricName: string
  unit: string | null
  direction: MetricDirection
  value: number
  logId?: string
}

export type PerformanceScopeTrend = {
  scopeType: ScopeType
  scopeId: string
  metricId: string
  trendDirection: TrendDirection
  lastSessionDate: string | null
  rollingAverage: number | null
}

export type HabitPerformanceSignals = {
  executionEvents: PerformanceExecutionEvent[]
  scopeTrends?: PerformanceScopeTrend[]
  recentWindowDays?: number
}

export type PerformanceMetricComponent = {
  id: string
  labelKey: string
  rawValue: number | string | null
  explanation: string
}

export type PerformanceEvidence = {
  evaluatedAt: string
  sampleCount: number
  confidence: number
  components: PerformanceMetricComponent[]
  inputsSummary: Record<string, number | string | null>
}

export type PerformanceResult = {
  habitId: string
  archetypeId: ActivityArchetypeId
  referenceDate: string

  records: PerformanceRecord[]
  scenarioRecords: PerformanceRecord[]
  categoryRecords: PerformanceRecord[]
  habitRecords: PerformanceRecord[]

  dominantFormStatus: FormStatus | null
  overview: PerformanceOverviewItem[]
  aggregateTrend: TrendDirection | null
  confidence: number

  categorySnapshots: CategoryFormSnapshot[]
  evidence: PerformanceEvidence

  engineVersion: string
}
