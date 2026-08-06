import { describe, expect, it } from 'vitest'

import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import type { FocusRecommendation } from '@/lib/focus'
import type { DashboardNavigableSummary } from '@/lib/presentation/dashboard-portfolio-groups'
import {
  resolveImportManualTarget,
  resolveQuickLogTarget,
} from '@/lib/presentation/quick-actions'

function summary(
  partial: Pick<HabitPlatformSummary, 'habitId' | 'habitName' | 'archetypeId'>
): HabitPlatformSummary {
  return partial as HabitPlatformSummary
}

function remainingItem(
  partial: Pick<HabitPlatformSummary, 'habitId' | 'habitName' | 'archetypeId'>
): FocusRecommendation {
  const navigable: DashboardNavigableSummary = {
    summary: summary(partial),
    href: `/habit/${partial.habitId}/overview`,
  }
  return {
    habitId: partial.habitId,
    navigable,
    priority: 1,
    reason: 'expected_today',
    recommendation: 'Due today',
  }
}

describe('quick-actions presentation', () => {
  it('resolves Quick Log from the top Remaining Focus habit', () => {
    const target = resolveQuickLogTarget([
      remainingItem({
        habitId: 'water-1',
        habitName: 'Water',
        archetypeId: 'water_intake',
      }),
      remainingItem({
        habitId: 'aim-1',
        habitName: 'Aim',
        archetypeId: 'aim_training',
      }),
    ])

    expect(target?.habitId).toBe('water-1')
    expect(target?.interactionLevel).toBe(1)
  })

  it('prefers Remaining Aim for Import / Manual, else any Aim summary', () => {
    const fromRemaining = resolveImportManualTarget(
      [
        remainingItem({
          habitId: 'aim-focus',
          habitName: 'Aim Focus',
          archetypeId: 'aim_training',
        }),
      ],
      [
        summary({
          habitId: 'aim-other',
          habitName: 'Aim Other',
          archetypeId: 'aim_training',
        }),
      ]
    )
    expect(fromRemaining?.habitId).toBe('aim-focus')

    const fromSummaries = resolveImportManualTarget(
      [
        remainingItem({
          habitId: 'water-1',
          habitName: 'Water',
          archetypeId: 'water_intake',
        }),
      ],
      [
        summary({
          habitId: 'aim-other',
          habitName: 'Aim Other',
          archetypeId: 'aim_training',
        }),
      ]
    )
    expect(fromSummaries?.habitId).toBe('aim-other')
  })

  it('returns null Quick Log when Remaining is empty', () => {
    expect(resolveQuickLogTarget([])).toBeNull()
  })
})
