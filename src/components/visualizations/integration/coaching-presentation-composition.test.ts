/**
 * @vitest-environment node
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

const root = process.cwd()

function read(relativePath: string): string {
  return readFileSync(resolve(root, relativePath), 'utf8')
}

const overviewVisualsSource = read(
  'src/components/visualizations/integration/AimVisualSummary.tsx'
)
const analyticsVisualsSource = read(
  'src/components/visualizations/integration/AimAnalyticsVisuals.tsx'
)
const overviewPageSource = read('src/app/habit/[habitId]/overview/page.tsx')
const analyticsPageSource = read('src/app/habit/[habitId]/analytics/page.tsx')

const presentationSources = [
  ['AimVisualSummary', overviewVisualsSource],
  ['AimAnalyticsVisuals', analyticsVisualsSource],
  ['Overview page', overviewPageSource],
  ['Analytics page', analyticsPageSource],
] as const

describe('Aim coaching presentation consumes CoachingResult', () => {
  it.each(presentationSources)(
    '%s does not generate its own practice recommendations',
    (_name, source) => {
      expect(source).not.toContain('generatePracticeRecommendations')
      expect(source).not.toContain('buildCoachingPrescriptionPlan')
      expect(source).not.toContain('buildIntentPlan')
    }
  )

  it('Weakness Snapshot builds from the canonical prescription only', () => {
    for (const source of [overviewVisualsSource, analyticsVisualsSource]) {
      expect(source).toContain('buildWeaknessSnapshotFromPrescription')
      expect(source).not.toMatch(/buildWeaknessSnapshot\(/)
    }
  })

  it('pages pass habitCoaching-derived values into the visual layers', () => {
    expect(overviewPageSource).toContain('habitCoaching?.prescription')
    expect(analyticsPageSource).toContain('prescription={habitCoaching?.prescription}')
    expect(overviewPageSource).toContain('presentIntentPlanFromCoaching')
  })
})
