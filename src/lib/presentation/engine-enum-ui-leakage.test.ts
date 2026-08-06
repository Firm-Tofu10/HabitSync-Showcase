/**
 * @vitest-environment node
 *
 * Shared Platform Summary owns Habit Day / Health presentation labels.
 * Overview surfaces must consume sharedPresentation — not rebuild labels
 * from engine enums.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

const root = process.cwd()

function readSrc(relativePath: string) {
  return readFileSync(resolve(root, relativePath), 'utf8')
}

const overviewSurfaces = [
  'src/components/water-intake/WaterIntakeOverviewView.tsx',
  'src/components/sleep/SleepOverviewView.tsx',
  'src/components/learning/LearningOverviewView.tsx',
  'src/components/checkoff/CustomHabitOverviewView.tsx',
  'src/app/habit/[habitId]/overview/page.tsx',
] as const

describe('Shared Platform Summary — Overview consumes sharedPresentation', () => {
  it('Overviews consume sharedPresentation labels (no per-view health presenters)', () => {
    for (const path of overviewSurfaces) {
      const source = readSrc(path)
      expect(source, path).toContain('sharedPresentation')
      expect(source, path).not.toContain('presentHabitHealthStateLabel')
      expect(source, path).not.toContain('presentExpectationHealthStateLabel')
      expect(source, path).not.toMatch(
        /value=\{platformSummary\?\.habitHealth\.healthState/
      )
      expect(source, path).not.toMatch(
        /value=\{platformSummary\?\.habitHealth\?\.expectationEvaluation\?\.state/
      )
    }
  })
})
