/**
 * Skill rating — long-term capability blend.
 * Spec: docs/architecture/system-specifications/skill.md
 */
export {
  computeSampleConfidence,
  computeSkillRating,
  CONFIDENCE_SATURATION_SESSIONS,
  RELIABILITY_FLOOR,
  SKILL_RATING_WEIGHTS,
} from '@/lib/analytics-v2/skill-rating/skill-rating'

export type { SkillRatingInput } from '@/lib/analytics-v2/skill-rating/skill-rating'
