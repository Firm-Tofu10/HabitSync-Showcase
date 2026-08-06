/**
 * The three components of a Skill Rating, each normalized to 0..100.
 * (See `skill-rating.ts` for the exact meaning and weighting of each.)
 */
export type SkillRatingComponents = {
  /** Historical weighted average vs the category ceiling (performance weight 0.75). */
  historical: number
  /** Current form vs the category ceiling (performance weight 0.25). */
  currentForm: number
  /** Estimate confidence from sample volume — GATES the score, not additive. */
  confidence: number
}

/**
 * Estimated long-term ability for a category (Analytics Engine V2 — Preview).
 *
 * `score` is a 0..100 blend of the three components; `confidence` is surfaced
 * separately so the UI can badge how trustworthy the estimate is.
 */
export type SkillRating = {
  score: number
  confidence: number
  components: SkillRatingComponents
}
