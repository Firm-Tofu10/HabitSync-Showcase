import type { CategorySkillRecord, SkillBalance } from './types'

/** Score spread (max - min) above which a skillset is "specialized". */
export const SPECIALIZED_SPREAD_THRESHOLD = 25

export function resolveSkillBalance(
  records: CategorySkillRecord[]
): SkillBalance | null {
  const scores = records
    .map((record) => record.skillRating)
    .filter((score): score is number => typeof score === 'number')

  if (scores.length < 2) {
    return null
  }

  const spread = Math.max(...scores) - Math.min(...scores)
  return spread >= SPECIALIZED_SPREAD_THRESHOLD ? 'specialized' : 'balanced'
}

export function resolveDominantCategory(
  records: CategorySkillRecord[]
): string | null {
  const ranked = [...records]
    .filter((record) => record.skillRating !== null)
    .sort((a, b) => (b.skillRating ?? 0) - (a.skillRating ?? 0))

  return ranked[0]?.category ?? null
}

export function resolveAggregateConfidence(records: CategorySkillRecord[]): number {
  if (records.length === 0) {
    return 0
  }

  const total = records.reduce((sum, record) => sum + record.confidence, 0)
  return Math.round(total / records.length)
}
