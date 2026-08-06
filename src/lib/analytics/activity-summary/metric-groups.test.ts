import { describe, expect, it } from 'vitest'

import { groupActivitySummaryMetrics, shouldRenderGroupedActivitySummary } from './metric-groups'
import type { ActivitySummaryMetric } from './types'

describe('groupActivitySummaryMetrics', () => {
  it('groups activity and consistency metrics in display order', () => {
    const metrics: ActivitySummaryMetric[] = [
      { label: 'This week', value: '2', group: 'activity' },
      { label: 'Last 30 days', value: '11', group: 'activity' },
      { label: 'Current streak', value: '3 days', group: 'consistency' },
      { label: 'Longest streak', value: '5 days', group: 'consistency' },
    ]

    const grouped = groupActivitySummaryMetrics(metrics)

    expect(grouped).toHaveLength(2)
    expect(grouped[0]?.label).toBe('Activity')
    expect(grouped[0]?.metrics).toHaveLength(2)
    expect(grouped[1]?.label).toBe('Consistency')
    expect(grouped[1]?.metrics).toHaveLength(2)
  })

  it('detects when grouped rendering should be used', () => {
    expect(
      shouldRenderGroupedActivitySummary({
        archetypeId: 'aim_training',
        title: 'Activity & Consistency',
        metrics: [
          { label: 'This week', value: '1', group: 'activity' },
          { label: 'Current streak', value: '1 day', group: 'consistency' },
        ],
        weekCount: 1,
        monthCount: 1,
        currentStreak: 1,
        longestStreak: 1,
      })
    ).toBe(true)
  })
})
