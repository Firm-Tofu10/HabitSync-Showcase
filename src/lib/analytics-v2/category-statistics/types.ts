import type { ScenarioCategory } from '@/lib/analytics/classification'
import type { MetricDirection, TrendDirection } from '@/lib/analytics/types'

import type { SkillRating } from '../skill-rating/types'

/**
 * CategoryStatistics — the shared per-category analytics model for
 * Analytics Engine V2.
 *
 * Intended to become the single input for Current Form, Skill Rating, Weakness
 * Detection, and a future Recommendation engine. For this Proof of Concept only
 * the Skill Profile visualization consumes it (via `skillRating`); the other
 * consumers remain on V1 analytics.
 *
 * All values describe ONE primary metric per category (Score → Accuracy →
 * first available), computed from weighted category attribution.
 */
export type CategoryStatistics = {
  category: ScenarioCategory
  metricId: string
  metricName: string
  unit: string | null
  direction: MetricDirection

  /** Sum of attribution weights across all contributing sessions. */
  weightedSessions: number
  /** Weighted mean of the metric value across all sessions. */
  weightedAverage: number | null
  /** Weighted mean over the recent window (default 30 days). */
  recentWeightedAverage: number | null
  /** Best (direction-aware) single value among contributing sessions. */
  bestValue: number | null

  /** `weightedAverage` as a 0..100 percent of `bestValue`. */
  historicalPercent: number | null
  /** `recentWeightedAverage` as a 0..100 percent of `bestValue`. */
  currentFormPercent: number | null

  /** Distinct sessions contributing any weight to this category. */
  sampleCount: number
  /** Direction passed through from V1 category trends when available. */
  trend: TrendDirection | null

  /** Blended long-term ability estimate (Analytics Engine V2 — Preview). */
  skillRating: SkillRating | null

  // Future hooks (see docs/analytics-engine-v2.md) — added without breaking
  // this interface: variance, difficultyIndex, timeDecayHalfLifeDays,
  // percentile, communityComparison.
}
