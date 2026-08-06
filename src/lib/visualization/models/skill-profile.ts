import type { RatingBand } from '@/lib/analytics-v2'

import type {
  VisualizationConfidence,
  VisualizationModelBase,
  VisualizationTrend,
} from '../types/common'

/**
 * One skill/category entry in a Skill Profile.
 *
 * Represents durable, long-term ability for a category — NOT today's form.
 * Values are reshaped from existing analytics (career/recent bests, current
 * form, trend, session volume); no new analytics are computed here.
 */
export interface SkillProfileEntry {
  /** Analytics category id (e.g. 'tracking'). */
  categoryId: string
  label: string
  /**
   * 0..100 durable skill estimate.
   *
   * PLACEHOLDER (Phase 2): currently "percent of career best" — how close the
   * current form is to the user's long-term (career) ceiling. This is a proxy
   * for demonstrated ability and is intentionally distinct from Current Form,
   * which uses percent of *recent* peak. See TODO in `skill-translators.ts`
   * for the intended long-term-weighted / percentile inputs.
   */
  score: number | null
  /** Confidence of the estimate (driven by session volume — see translator). */
  confidence: VisualizationConfidence
  /** Optional long-term direction, passed through from analytics. */
  trend?: VisualizationTrend
  /** Supporting values (career best, recent best, current form, sessions). */
  metrics?: { label: string; value: string }[]

  // --- Community Benchmark fields (Analytics Engine V2.5 — optional) ---
  // Populated only when a benchmark dataset is supplied to the translator.
  // The visualization renders correctly whether or not these are present.
  /** Population average rating for this category (0..100). */
  communityAverage?: number
  /** Target value for a requested goal profile (e.g. Voltaic Diamond). */
  goalValue?: number
  /** Estimated population percentile (0..100). */
  estimatedPercentile?: number
  /** Qualitative band relative to the population. */
  ratingBand?: RatingBand
}

/** Presentation-only descriptor of overall skillset shape. */
export type SkillProfileBalance = 'balanced' | 'specialized' | 'mixed'

/**
 * SkillProfileModel — long-term strengths across categories.
 *
 * Answers: "What am I actually good at?"
 *
 * Deliberately separate from Current Form (`CategoryHealthModel` /
 * `percentOfRecentPeak`): Skill Profile is slow-moving and reflects durable
 * ability, while Current Form reflects proximity to a recent peak.
 */
export interface SkillProfileModel extends VisualizationModelBase {
  kind: 'skill_profile'
  entries: SkillProfileEntry[]
  /** Overall estimate confidence (aggregated across entries). */
  confidence: VisualizationConfidence
  /** Whether the skillset is balanced or specialized (derived from score spread). */
  balance?: SkillProfileBalance
}
