/**
 * @vitest-environment node
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

const root = process.cwd()

function readSrc(relativePath: string) {
  return readFileSync(resolve(root, relativePath), 'utf8')
}

describe('Logging temporal composition (G1A Logging migration)', () => {
  const loggingForms = [
    'src/hooks/useLoggingPerformedDateDefaults.ts',
    'src/components/checkoff/SimpleCheckoffForm.tsx',
    'src/components/aim-training/AimQuickLogForm.tsx',
    'src/components/water-intake/WaterLogQuickForm.tsx',
    'src/components/sleep/SleepLogQuickForm.tsx',
    'src/components/learning/StudyLogForm.tsx',
    'src/components/logging/NotTodayOutcomeControl.tsx',
    'src/components/logs/LogPerformedDateField.tsx',
  ] as const

  it('logging defaults consume Canonical Temporal Context (not legacy presentation hook)', () => {
    const defaultsSource = readSrc('src/hooks/useLoggingPerformedDateDefaults.ts')
    expect(defaultsSource).toMatch(/useCanonicalTemporalContext\s*\(/)
    expect(defaultsSource).not.toMatch(/useCalendarToday\s*\(/)
    expect(defaultsSource).not.toMatch(/usePresentationReferenceDate\s*\(/)
    expect(defaultsSource).not.toMatch(/getDefaultPerformedDate\s*\(/)
    expect(defaultsSource).toContain('presentationReferenceDate')
    expect(defaultsSource).toContain('calendarTodayDateKey')
    expect(defaultsSource).toContain('timeSettings')
  })

  it('production logging forms do not call usePresentationReferenceDate', () => {
    for (const relativePath of loggingForms) {
      const source = readSrc(relativePath)
      expect(source, relativePath).not.toMatch(/usePresentationReferenceDate\s*\(/)
    }
  })

  it('production logging forms do not independently call getDefaultPerformedDate', () => {
    for (const relativePath of loggingForms) {
      const source = readSrc(relativePath)
      expect(source, relativePath).not.toMatch(/getDefaultPerformedDate\s*\(/)
    }
  })

  it('DashboardHabitLogBridge does not establish a separate temporal provider', () => {
    const bridgeSource = readSrc(
      'src/components/dashboard/DashboardHabitLogBridge.tsx'
    )
    expect(bridgeSource).not.toContain('CanonicalTemporalProvider')
    expect(bridgeSource).not.toContain('PersonalizationProvider')
    expect(bridgeSource).toContain('HabitProvider')
  })
})
