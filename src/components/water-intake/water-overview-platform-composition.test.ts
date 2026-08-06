/**
 * @vitest-environment node
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

const root = process.cwd()
const overviewSource = readFileSync(
  resolve(root, 'src/components/water-intake/WaterIntakeOverviewView.tsx'),
  'utf8'
)

describe('Water Overview Platform Summary composition', () => {
  it('consumes buildWaterHabitPlatformSummaryFromData (canonical Platform Summary)', () => {
    expect(overviewSource).toContain('buildWaterHabitPlatformSummaryFromData')
    expect(overviewSource).toMatch(/capacity:\s*capacityContext/)
  })

  it('does not independently orchestrate Consistency / Health / platform Coaching', () => {
    expect(overviewSource).not.toContain('evaluateWaterIntakeConsistency')
    expect(overviewSource).not.toContain('evaluateWaterIntakeHealth')
    expect(overviewSource).not.toContain('evaluateWaterIntakeCoaching')
    expect(overviewSource).not.toContain('resolveHabitVacationDateKeys')
  })

  it('keeps Water-specific analytics for hydration presentation only', () => {
    expect(overviewSource).toContain('buildWaterIntakeAnalytics')
    expect(overviewSource).toMatch(/consistency:\s*platformSummary\.habitConsistency/)
    expect(overviewSource).toContain('fetchWaterIntakeEntries')
    expect(overviewSource).toContain('WaterVisualSummary')
  })

  it('surfaces Capacity status like Learning Overview', () => {
    expect(overviewSource).toContain('HabitCapacityStatusPanel')
    expect(overviewSource).toContain('capacityReferenceDate')
  })
})
