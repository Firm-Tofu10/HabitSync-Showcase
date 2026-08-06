import type { SkillRating, SkillRatingComponents } from './types'

/**
 * Skill Rating Engine (Analytics Engine V2 — Preview).
 *
 * Question: "What is this person's estimated long-term ability in a category?"
 *
 * Deliberately simple and understandable so it can be replaced later without
 * touching the rest of the app.
 *
 *   performance = 0.75 * historical      (durable ability vs your own ceiling)
 *               + 0.25 * currentForm     (how you're performing lately)
 *
 *   reliability = RELIABILITY_FLOOR + (1 - RELIABILITY_FLOOR) * (confidence / 100)
 *
 *   Skill Rating = performance * reliability
 *
 * Why confidence GATES (multiplies) rather than adds: the original design added
 * confidence at only 15%, which was far too weak to counter the fact that
 * `historical = average / best` sits near 100% for a category with just one or
 * two sessions (its average IS close to its lone best). Rarely-trained
 * categories therefore out-ranked genuinely strong ones. Using confidence as a
 * multiplier means a thinly-sampled category is scaled down toward the floor
 * until it earns trust through volume — a far more believable ranking.
 */
export const SKILL_RATING_WEIGHTS = {
  historical: 0.75,
  currentForm: 0.25,
} as const

/**
 * Minimum reliability scale applied at zero confidence. Keeps a brand-new
 * category from reading as literally 0 while still ranking it well below a
 * well-sampled one. Well-sampled categories (confidence 100) scale by 1.0.
 */
export const RELIABILITY_FLOOR = 0.4

/**
 * Weighted sessions at which sample confidence saturates to 100.
 * Aligned with the "high confidence" session threshold used elsewhere.
 */
export const CONFIDENCE_SATURATION_SESSIONS = 15

function clamp0to100(value: number): number {
  return Math.max(0, Math.min(100, value))
}

function round1(value: number): number {
  return Math.round(value * 10) / 10
}

/**
 * Map weighted session volume to a 0..100 confidence component.
 * Linear ramp to `CONFIDENCE_SATURATION_SESSIONS`, then flat at 100.
 */
export function computeSampleConfidence(
  weightedSessions: number,
  saturation: number = CONFIDENCE_SATURATION_SESSIONS
): number {
  if (!Number.isFinite(weightedSessions) || weightedSessions <= 0 || saturation <= 0) {
    return 0
  }
  return clamp0to100((Math.min(weightedSessions, saturation) / saturation) * 100)
}

export type SkillRatingInput = {
  /** Historical weighted average vs ceiling, 0..100 (may be null). */
  historicalPercent: number | null
  /** Current form vs ceiling, 0..100 (may be null). */
  currentFormPercent: number | null
  /** Weighted session volume feeding the confidence component. */
  weightedSessions: number
}

/**
 * Compute a Skill Rating from pre-normalized components.
 *
 * Returns `null` when neither performance component is available (nothing to
 * rate yet). If only one performance component exists it stands in for the
 * other so the estimate degrades gracefully rather than collapsing to 0.
 */
export function computeSkillRating(input: SkillRatingInput): SkillRating | null {
  const { historicalPercent, currentFormPercent, weightedSessions } = input

  if (historicalPercent === null && currentFormPercent === null) {
    return null
  }

  const historical = clamp0to100(historicalPercent ?? currentFormPercent ?? 0)
  const currentForm = clamp0to100(currentFormPercent ?? historicalPercent ?? 0)
  const confidence = computeSampleConfidence(weightedSessions)

  const performance =
    historical * SKILL_RATING_WEIGHTS.historical +
    currentForm * SKILL_RATING_WEIGHTS.currentForm
  const reliability = RELIABILITY_FLOOR + (1 - RELIABILITY_FLOOR) * (confidence / 100)

  const score = clamp0to100(performance * reliability)

  const components: SkillRatingComponents = {
    historical: round1(historical),
    currentForm: round1(currentForm),
    confidence: round1(confidence),
  }

  return { score: round1(score), confidence: Math.round(confidence), components }
}
