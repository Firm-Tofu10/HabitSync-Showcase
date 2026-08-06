/**
 * @vitest-environment node
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

describe('HabitContext temporal composition (G1A HabitContext migration)', () => {
  const contextSource = readFileSync(
    resolve(process.cwd(), 'src/contexts/HabitContext.tsx'),
    'utf8'
  )
  const shellSource = readFileSync(
    resolve(process.cwd(), 'src/components/layout/HabitShell.tsx'),
    'utf8'
  )

  it('HabitContext consumes Canonical Temporal Context (not legacy presentation hook)', () => {
    expect(contextSource).toMatch(/useCanonicalTemporalContext\s*\(/)
    expect(contextSource).toContain('evaluationReferenceDate')
    expect(contextSource).not.toMatch(/usePresentationReferenceDate\s*\(/)
  })

  it('HabitShell places HabitProvider under PersonalizationProvider', () => {
    expect(shellSource.indexOf('<PersonalizationProvider')).toBeLessThan(
      shellSource.indexOf('<HabitProvider habitId={habitId}>')
    )
  })
})
