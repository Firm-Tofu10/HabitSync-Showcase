/**
 * @vitest-environment node
 *
 * Phase 2C — Presentation Language Contract migration guards.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { presentFormStatus } from '@/lib/analytics/activity-summary/health-presentation'
import { presentCapacityBannerCopy } from '@/lib/capacity/resolve-capacity-context'
import { presentGoalHealthStatusLabel } from '@/lib/goals/goal-health'
import { formatFormStatus } from '@/lib/performance/form-status'
import { PRESENTATION_TERMINOLOGY } from '@/lib/presentation/terminology'

const root = process.cwd()

function readSrc(relativePath: string) {
  return readFileSync(resolve(root, relativePath), 'utf8')
}

describe('Phase 2C — Presentation Language Contract', () => {
  it('maps Performance Form STABLE → Expected', () => {
    expect(presentFormStatus('STABLE').label).toBe('Expected')
    expect(formatFormStatus('STABLE')).toBe('Expected')
  })

  it('maps Performance Form statuses to Current Form v2 labels', () => {
    expect(presentFormStatus('NEAR_PEAK').label).toBe('Peak')
    expect(presentFormStatus('ABOVE_BASELINE').label).toBe('Strong')
    expect(presentFormStatus('RECOVERING').label).toBe('Off Pace')
    expect(presentFormStatus('BELOW_BASELINE').label).toBe('Underperforming')
    expect(presentFormStatus('BELOW_BASELINE').description).toMatch(
      /not a Health or Consistency failure/i
    )
    expect(formatFormStatus('NEAR_PEAK')).toBe('Peak')
    expect(formatFormStatus('RECOVERING')).toBe('Off Pace')
  })

  it('gates low-sample comparative Form to Baseline forming', () => {
    expect(presentFormStatus('BELOW_BASELINE', { sampleCount: 2 }).label).toBe(
      PRESENTATION_TERMINOLOGY.baselineForming
    )
  })

  it('Aim archetype copy separates Form from Health and Consistency', () => {
    const source = readSrc('src/lib/presentation/archetype-presentation.ts')
    expect(source).toContain("dashboardFormLabel: 'Current Form'")
    expect(source).toContain("evaluationPanelTitle: 'Training progress'")
    expect(source).not.toContain("evaluationPanelTitle: 'Consistency & Evaluation'")
  })

  it('maps Goal Health bands without Stable/Strong collisions', () => {
    expect(presentGoalHealthStatusLabel('excellent')).toBe('Excellent')
    expect(presentGoalHealthStatusLabel('strong')).toBe('On Track')
    expect(presentGoalHealthStatusLabel('stable')).toBe('Steady')
    expect(presentGoalHealthStatusLabel('needs_attention')).toBe('Needs Attention')
  })

  it('uses Vacation Mode as the Capacity product term', () => {
    const copy = presentCapacityBannerCopy({
      id: 'v1',
      userId: 'u1',
      type: 'vacation',
      title: 'Vacation',
      startDate: '2026-07-10',
      endDate: '2026-07-20',
      status: 'active',
      expectationStrategy: 'pause',
      affectedHabitIds: [],
      affectedGoalIds: [],
      activeHabitIds: [],
      optionalHabitIds: [],
      createdAt: '2026-07-01T00:00:00.000Z',
    })
    expect(copy.title).toBe(PRESENTATION_TERMINOLOGY.vacationMode)
    expect(copy.title).not.toContain('Active')
  })

  it('does not render deprecated Capacity brands in header indicator', () => {
    const source = readSrc('src/components/dashboard/VacationModeHeaderIndicator.tsx')
    expect(source).toContain('Vacation Mode')
    expect(source).not.toContain('Vacation Mode Active')
    expect(source).not.toContain('Vacation Active')
  })

  it('compact cards label Shared Streak and Health Score', () => {
    const source = readSrc('src/components/dashboard/DashboardCompactHabitCard.tsx')
    expect(source).toContain('PRESENTATION_TERMINOLOGY.sharedStreak')
    expect(source).toContain('PRESENTATION_TERMINOLOGY.healthScore')
    expect(source).toContain('PRESENTATION_TERMINOLOGY.form')
  })

  it('Goals surfaces avoid engineer composition copy', () => {
    expect(readSrc('src/components/goals/GoalsManagementView.tsx')).not.toMatch(
      /composes existing habit/i
    )
    expect(readSrc('src/components/goals/GoalDetailView.tsx')).not.toMatch(/platform outputs/i)
  })
})
