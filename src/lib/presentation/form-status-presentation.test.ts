import { describe, expect, it } from 'vitest'

import { PRESENTATION_TERMINOLOGY } from './terminology'
import {
  formatPerformanceFormStatusLabel,
  presentPerformanceFormStatus,
} from './form-status-presentation'

describe('presentPerformanceFormStatus', () => {
  it('maps engine FormStatus enums to Current Form v2 labels', () => {
    expect(presentPerformanceFormStatus('NEAR_PEAK')).toEqual({
      label: 'Peak',
      description: 'Near the top of your recent performance.',
    })
    expect(presentPerformanceFormStatus('ABOVE_BASELINE').label).toBe('Strong')
    expect(presentPerformanceFormStatus('STABLE').label).toBe('Expected')
    expect(presentPerformanceFormStatus('RECOVERING').label).toBe('Off Pace')
    expect(presentPerformanceFormStatus('BELOW_BASELINE')).toEqual({
      label: 'Underperforming',
      description:
        'Performance below your recent peak — not a Health or Consistency failure.',
    })
  })

  it('maps legacy presentation labels to the same vocabulary', () => {
    expect(presentPerformanceFormStatus('Recovering').label).toBe('Off Pace')
    expect(presentPerformanceFormStatus('Near Peak').label).toBe('Peak')
    expect(presentPerformanceFormStatus('Steady').label).toBe('Expected')
    expect(presentPerformanceFormStatus('Below Baseline').label).toBe('Underperforming')
  })

  it('formats null as em dash for compact cells', () => {
    expect(formatPerformanceFormStatusLabel(null)).toBe('—')
    expect(presentPerformanceFormStatus(null).label).toBe('Expected')
  })

  it('gates comparative Form labels when sample count is low (metric-audit)', () => {
    const gated = presentPerformanceFormStatus('BELOW_BASELINE', { sampleCount: 3 })
    expect(gated.label).toBe(PRESENTATION_TERMINOLOGY.baselineForming)
    expect(gated.description).toContain('3 sessions')
    expect(gated.description).toMatch(/not Health or Consistency/i)
  })

  it('does not gate Expected (STABLE) on low sample count', () => {
    expect(presentPerformanceFormStatus('STABLE', { sampleCount: 2 }).label).toBe(
      'Expected'
    )
  })

  it('qualifies medium-sample comparative Form as early signal', () => {
    const early = presentPerformanceFormStatus('BELOW_BASELINE', { sampleCount: 8 })
    expect(early.label).toBe('Underperforming')
    expect(early.description).toContain('Early signal (8 sessions)')
  })
})
