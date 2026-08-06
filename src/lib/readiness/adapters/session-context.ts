import type { SessionContextOverviewItem } from '@/lib/analytics/session-context'

import type { SessionContextSignal } from '../types'

export function mapSessionContextOverview(
  items: SessionContextOverviewItem[]
): SessionContextSignal[] {
  return items.map((item) => ({
    category: item.category,
    warmupPercent: item.warmupPercentage,
    fatigueRate: item.fatigueRate,
    sessionSampleCount: item.blocks,
  }))
}
