/**
 * @vitest-environment node
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

describe('Home temporal composition (G1A Phase 2B)', () => {
  const pageSource = readFileSync(resolve(process.cwd(), 'src/app/page.tsx'), 'utf8')
  const dashboardSource = readFileSync(
    resolve(process.cwd(), 'src/components/dashboard/GlobalDashboardView.tsx'),
    'utf8'
  )

  it('Home authenticated tree consumes Canonical Temporal Context', () => {
    expect(pageSource).toContain('useCanonicalTemporalContext')
    expect(pageSource).toContain('capacityReferenceDate')
    expect(pageSource).not.toMatch(/usePresentationReferenceDate\s*\(/)
  })

  it('Dashboard consumes Canonical Temporal Context (not legacy presentation hook)', () => {
    expect(dashboardSource).toContain('useCanonicalTemporalContext')
    expect(dashboardSource).toContain('capacityReferenceDate')
    expect(dashboardSource).not.toMatch(/usePresentationReferenceDate\s*\(/)
  })

  it('does not keep dual outer Habit Day derivation on Home', () => {
    // Capacity fetch must live under CTRB with authenticated content.
    expect(pageSource).toContain('HomeAuthenticatedContent')
    expect(pageSource).toMatch(
      /PersonalizationProvider[\s\S]*HomeAuthenticatedContent/
    )
  })
})
