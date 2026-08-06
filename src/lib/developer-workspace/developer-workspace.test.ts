import { describe, expect, it } from 'vitest'

import {
  buildEngineeringSummary,
  CURRENT_MILESTONE,
  DEVELOPER_WORKSPACE_NAV,
  ENGINEERING_INITIATIVES,
  getEngineeringSummary,
  isDeveloperWorkspaceEnabled,
  isDeveloperWorkspaceNavVisible,
  resetEngineeringSummaryCache,
} from '@/lib/developer-workspace'

describe('engineering catalog', () => {
  it('exposes navigable modules and enriched initiatives', () => {
    expect(DEVELOPER_WORKSPACE_NAV.map((item) => item.id)).toContain('roadmap')
    expect(ENGINEERING_INITIATIVES.some((item) => item.completionCriteria.length > 0)).toBe(true)
    expect(CURRENT_MILESTONE.exitCriteria.length).toBeGreaterThan(0)
  })
})

describe('engineering summary', () => {
  it('owns shared aggregates consumed by workspace pages', () => {
    resetEngineeringSummaryCache()
    const summary = buildEngineeringSummary()

    expect(summary.roadmap.initiativeCounts.total).toBe(ENGINEERING_INITIATIVES.length)
    expect(summary.roadmap.blockedInitiatives.every((i) => i.status === 'blocked')).toBe(true)
    expect(summary.readinessCounts.total).toBe(summary.readinessTasks.length)
    expect(summary.readinessCounts.completionRate).toBeGreaterThanOrEqual(0)
    expect(summary.readinessCounts.completionRate).toBeLessThanOrEqual(1)
    expect(summary.pipelineStages.map((s) => s.id)).toEqual([
      'habit',
      'archetype',
      'health',
      'consistency',
      'performance',
      'readiness',
      'coaching',
      'platform-summary',
      'presentation',
    ])
    expect(summary.inspectorContractLinks.health.path).toContain('habit-health')
    expect(summary.labels.initiativeStatus('blocked')).toBe('Blocked')
    expect(summary.labels.readinessStatus('in_progress')).toBe('In Progress')
  })

  it('caches getEngineeringSummary until reset', () => {
    resetEngineeringSummaryCache()
    const a = getEngineeringSummary()
    const b = getEngineeringSummary()
    expect(a).toBe(b)
    resetEngineeringSummaryCache()
    const c = getEngineeringSummary()
    expect(c).not.toBe(a)
  })
})

describe('developer workspace access', () => {
  it('is enabled in the current Node test environment', () => {
    expect(isDeveloperWorkspaceEnabled()).toBe(true)
  })

  it('hides product-nav entry outside development (test/production)', () => {
    expect(isDeveloperWorkspaceNavVisible()).toBe(false)
  })
})
