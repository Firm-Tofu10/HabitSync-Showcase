import { describe, expect, it } from 'vitest'

import {
  DASHBOARD_LEVEL_THREE_ACTIONS,
  getDashboardArchetypeIcon,
  getDashboardLogActionLabel,
  resolveDashboardInteractionLevel,
} from '@/lib/navigation/dashboard-interaction-policy'

describe('dashboard-interaction-policy', () => {
  it('maps active archetypes to Progressive Interaction Model levels', () => {
    expect(resolveDashboardInteractionLevel('water_intake')).toBe(1)
    expect(resolveDashboardInteractionLevel('custom')).toBe(1)
    expect(resolveDashboardInteractionLevel('learning')).toBe(2)
    expect(resolveDashboardInteractionLevel('aim_training')).toBe(3)
  })

  it('provides dashboard action labels for Level 1 and 2', () => {
    expect(getDashboardLogActionLabel(1, 'water_intake')).toBe('Log')
    expect(getDashboardLogActionLabel(1, 'custom')).toBe('Answer')
    expect(getDashboardLogActionLabel(2)).toBe('Log study')
    expect(getDashboardLogActionLabel(3)).toBe('')
  })

  it('provides standardized Level 3 action labels', () => {
    expect(DASHBOARD_LEVEL_THREE_ACTIONS.importSession).toBe('Import Session')
    expect(DASHBOARD_LEVEL_THREE_ACTIONS.manualSession).toBe('Manual Session')
  })

  it('provides archetype icons for dashboard cards', () => {
    expect(getDashboardArchetypeIcon('water_intake')).toBe('💧')
    expect(getDashboardArchetypeIcon('learning')).toBe('📚')
    expect(getDashboardArchetypeIcon('aim_training')).toBe('🎯')
    expect(getDashboardArchetypeIcon('custom')).toBe('✓')
  })
})
