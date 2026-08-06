/**
 * Thin re-exports — canonical streak presentation ownership lives in
 * `@/lib/presentation/hierarchical-streak`. Activity Summary translators must
 * not format streaks independently.
 */

export {
  formatCanonicalOrActiveStreakLabel,
  formatCompactStreakLabel,
  formatStreakPresentationUnit,
  isPrimaryStreakOpportunityBased,
  resolveCanonicalOrActiveStreak,
  resolveHierarchicalStreakPresentation,
  resolveStreakPresentationUnit,
  type HierarchicalStreakPresentation,
  type StreakPresentationUnit,
} from '@/lib/presentation/hierarchical-streak'
