/**
 * @vitest-environment node
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

const root = process.cwd()
const overviewSource = readFileSync(
  resolve(root, 'src/components/sleep/SleepOverviewView.tsx'),
  'utf8'
)

describe('Sleep Overview Platform Summary composition', () => {
  it('consumes buildSleepHabitPlatformSummaryFromData (canonical Platform Summary)', () => {
    expect(overviewSource).toContain('buildSleepHabitPlatformSummaryFromData')
    expect(overviewSource).toMatch(/capacity:\s*capacityContext/)
  })

  it('does not independently orchestrate Consistency / Health / platform Coaching', () => {
    expect(overviewSource).not.toContain('evaluateConsistency')
    expect(overviewSource).not.toContain('evaluateHabitHealth')
    expect(overviewSource).not.toContain('evaluateCoaching')
    expect(overviewSource).not.toContain('buildCustomCheckoffPlatformSummary')
    expect(overviewSource).not.toContain('resolveHabitVacationDateKeys')
  })

  it('keeps Sleep-specific presentation for nights / timeline / quick log', () => {
    expect(overviewSource).toContain('fetchSleepEntries')
    expect(overviewSource).toContain('fetchLogsForDisplay')
    expect(overviewSource).toContain('SleepLogQuickForm')
    expect(overviewSource).toContain('buildRecentActivityForArchetype')
  })

  it('surfaces Capacity status like Water / Learning Overview', () => {
    expect(overviewSource).toContain('HabitCapacityStatusPanel')
    expect(overviewSource).toContain('capacityReferenceDate')
  })
})
