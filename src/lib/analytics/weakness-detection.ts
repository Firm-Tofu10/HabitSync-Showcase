/**
 * Backward-compatibility shim — category form snapshots moved to Performance Engine.
 * Spec: docs/architecture/system-specifications/performance.md
 *
 * @deprecated Use `CategoryFormSnapshot` from `@/lib/performance`.
 */
import type { ScenarioCategory } from '@/lib/analytics/classification/types'
import type { TrendDirection } from './types'

export {
  buildCategoryFormSnapshots,
  getImprovingCategories,
  getDecliningCategories,
  getNeglectedCategories,
  getLowVolumeCategories,
  rankCategoriesForCoachingPriority,
  type CategoryFormOptions,
} from '@/lib/performance'

import {
  buildCategoryFormSnapshots,
  type CategoryFormFlag,
  type CategoryFormSnapshot,
} from '@/lib/performance'

/** @deprecated Use CategoryFormFlag from `@/lib/performance`. */
export type CategoryHealthFlag = CategoryFormFlag

/** @deprecated Use CategoryFormSnapshot from `@/lib/performance`. */
export type CategoryHealthSnapshot = CategoryFormSnapshot & {
  category: ScenarioCategory
}

/** @deprecated Use CategoryFormOptions from `@/lib/performance`. */
export type CategoryHealthOptions = import('@/lib/performance').CategoryFormOptions

/**
 * @deprecated Use buildCategoryFormSnapshots from `@/lib/performance`.
 */
export function buildCategoryHealthSnapshots(
  summaries: import('./types').CategoryActivitySummary[],
  options: CategoryHealthOptions = {}
): CategoryHealthSnapshot[] {
  return buildCategoryFormSnapshots(summaries, options).map((snapshot) => ({
    ...snapshot,
    category: snapshot.category as ScenarioCategory,
    primaryTrendDirection: snapshot.primaryTrendDirection as TrendDirection,
  }))
}
