/**
 * @vitest-environment node
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

describe('Goals temporal composition (G1A Phase 2A/2C)', () => {
  const layoutSource = readFileSync(
    resolve(process.cwd(), 'src/app/goals/layout.tsx'),
    'utf8'
  )
  const listPageSource = readFileSync(
    resolve(process.cwd(), 'src/app/goals/page.tsx'),
    'utf8'
  )
  const detailPageSource = readFileSync(
    resolve(process.cwd(), 'src/app/goals/[goalId]/page.tsx'),
    'utf8'
  )
  const managementSource = readFileSync(
    resolve(process.cwd(), 'src/components/goals/GoalsManagementView.tsx'),
    'utf8'
  )
  const dashboardHookSource = readFileSync(
    resolve(process.cwd(), 'src/hooks/useGoalDashboard.ts'),
    'utf8'
  )

  it('mounts PersonalizationProvider once in goals layout for list and detail', () => {
    expect(layoutSource).toContain('PersonalizationProvider')
    expect(layoutSource).toContain('userId={userId}')
    expect(listPageSource).not.toContain('PersonalizationProvider')
    expect(detailPageSource).not.toContain('PersonalizationProvider')
    expect(managementSource).not.toContain('PersonalizationProvider')
  })

  it('Goals production consumers use Canonical Temporal Context (not legacy presentation hook)', () => {
    expect(managementSource).toMatch(/useCanonicalTemporalContext\s*\(/)
    expect(detailPageSource).toMatch(/useCanonicalTemporalContext\s*\(/)
    expect(dashboardHookSource).toMatch(/useCanonicalTemporalContext\s*\(/)

    expect(managementSource).not.toMatch(/usePresentationReferenceDate\s*\(/)
    expect(detailPageSource).not.toMatch(/usePresentationReferenceDate\s*\(/)
    expect(dashboardHookSource).not.toMatch(/usePresentationReferenceDate\s*\(/)
  })

  it('Goals capacity uses capacityReferenceDate from CTC', () => {
    expect(managementSource).toContain('capacityReferenceDate')
    expect(detailPageSource).toContain('capacityReferenceDate')
    expect(dashboardHookSource).toContain('capacityReferenceDate')
  })

  it('Goals use the canonical Capacity → summary → Habit Day → AF pipeline', () => {
    expect(dashboardHookSource).toContain('buildCanonicalEnrichedPlatformSummaries')
    expect(dashboardHookSource).toContain('buildCapacityContext(organization.habitGoalMap)')
    expect(dashboardHookSource).not.toMatch(
      /buildAllHabitPlatformSummaries\s*\(\s*supabase\s*,\s*habits\s*,\s*evaluationReferenceDate\s*\)/
    )
  })

  it('Goal reviews use evaluationReferenceDate from CTC', () => {
    expect(detailPageSource).toContain('evaluationReferenceDate')
  })
})
