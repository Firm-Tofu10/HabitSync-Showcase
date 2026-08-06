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

describe('Habit presentation layer temporal composition (G1A Overview migration)', () => {
  const presentationFiles = [
    'src/hooks/useDailyContext.ts',
    'src/app/habit/[habitId]/overview/page.tsx',
    'src/app/habit/[habitId]/analytics/page.tsx',
    'src/components/learning/LearningOverviewView.tsx',
    'src/components/water-intake/WaterIntakeOverviewView.tsx',
    'src/components/sleep/SleepOverviewView.tsx',
    'src/components/checkoff/CustomHabitOverviewView.tsx',
  ] as const

  it('presentation consumers use Canonical Temporal Context (not legacy presentation hook)', () => {
    for (const relativePath of presentationFiles) {
      const source = readSrc(relativePath)
      expect(source, relativePath).toMatch(/useCanonicalTemporalContext\s*\(/)
      expect(source, relativePath).not.toMatch(/usePresentationReferenceDate\s*\(/)
    }
  })

  it('Learning overview uses capacityReferenceDate for capacity events', () => {
    const source = readSrc('src/components/learning/LearningOverviewView.tsx')
    expect(source).toContain('capacityReferenceDate')
    expect(source).toContain('useCapacityEvents')
  })

  it('Water overview uses capacityReferenceDate for capacity events', () => {
    const source = readSrc('src/components/water-intake/WaterIntakeOverviewView.tsx')
    expect(source).toContain('capacityReferenceDate')
    expect(source).toContain('useCapacityEvents')
  })

  it('Sleep overview uses capacityReferenceDate for capacity events', () => {
    const source = readSrc('src/components/sleep/SleepOverviewView.tsx')
    expect(source).toContain('capacityReferenceDate')
    expect(source).toContain('useCapacityEvents')
  })
})
