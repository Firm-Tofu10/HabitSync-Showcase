// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import type {
  ReadinessSnapshot as ReadinessSnapshotModel,
  RecommendationSnapshot as RecommendationSnapshotModel,
  TrendSeries,
} from '@/lib/visualization'

import { VisualizationRenderer } from '../VisualizationRenderer'
import { ConfidenceIndicator } from './ConfidenceIndicator'
import { ExpandableEvidencePanel } from './ExpandableEvidencePanel'
import { buildModelEvidence } from './build-model-evidence'

afterEach(cleanup)

const trend: TrendSeries = {
  kind: 'trend_series',
  id: 'trend',
  title: 'Performance Timeline',
  question: 'Am I improving?',
  unit: '%',
  empty: false,
  lines: [
    {
      id: 'acc',
      label: 'Accuracy',
      points: [
        { x: '2026-06-01', y: 80 },
        { x: '2026-06-02', y: 88 },
      ],
    },
  ],
}

const readiness: ReadinessSnapshotModel = {
  kind: 'readiness_snapshot',
  id: 'readiness',
  title: 'Readiness',
  question: 'Am I ready to perform?',
  empty: false,
  state: 'READY',
  score: 72,
  confidence: 'medium',
  evidence: ['Slept 7h', 'Consistent recent sessions'],
  gauge: { min: 0, max: 100, value: 72 },
}

const recommendation: RecommendationSnapshotModel = {
  kind: 'recommendation_snapshot',
  id: 'rec',
  title: 'Weakness Snapshot',
  question: 'What should I train today?',
  empty: false,
  items: [
    {
      categoryId: 'tracking',
      label: 'Tracking',
      headline: 'Tracking is below recent peak',
      priority: 1,
      severity: 'high',
      suggestedScenarios: ['Smoothbot', 'Thin Gauntlet'],
      evidence: ['Accuracy down 6%', 'Last 5 sessions declining'],
    },
  ],
}

describe('buildModelEvidence', () => {
  it('derives trend evidence with a current-trend section', () => {
    const evidence = buildModelEvidence(trend)
    expect(evidence.summary).toMatch(/improving/i)
    expect(evidence.sections.map((s) => s.title)).toContain('Current trend')
    expect(evidence.sections.map((s) => s.title)).toContain('Coach interpretation')
  })

  it('surfaces known limitations when readiness confidence is not high', () => {
    const evidence = buildModelEvidence(readiness)
    expect(evidence.confidence).toBe('medium')
    expect(evidence.sections.map((s) => s.title)).toContain('Known limitations')
  })

  it('builds one section per recommendation with scenarios as tags', () => {
    const evidence = buildModelEvidence(recommendation)
    const section = evidence.sections[0]
    expect(section.title).toContain('Tracking')
    expect(section.tags?.map((t) => t.label)).toEqual(['Smoothbot', 'Thin Gauntlet'])
    expect(section.bullets).toContain('Accuracy down 6%')
  })

  it('merges extras (prepend/append/summary override)', () => {
    const evidence = buildModelEvidence(trend, {
      summary: 'Custom summary',
      appendSections: [{ title: 'Training intent', metrics: [{ label: 'Intent', value: 'IMPROVE' }] }],
    })
    expect(evidence.summary).toBe('Custom summary')
    expect(evidence.sections.at(-1)?.title).toBe('Training intent')
  })

  it('returns an empty-text fallback for an empty model', () => {
    const emptyTrend: TrendSeries = { ...trend, empty: true, lines: [{ id: 'acc', label: 'Accuracy', points: [] }] }
    const evidence = buildModelEvidence(emptyTrend)
    expect(evidence.sections).toHaveLength(0)
    expect(evidence.emptyText).toBeTruthy()
  })
})

describe('ExpandableEvidencePanel', () => {
  it('renders sections and a confidence indicator', () => {
    render(<ExpandableEvidencePanel model={buildModelEvidence(readiness)} />)
    expect(screen.getByText('Recovery & consistency signals')).toBeTruthy()
    expect(screen.getByText('Slept 7h')).toBeTruthy()
    expect(screen.getAllByLabelText(/confidence: medium/i).length).toBeGreaterThan(0)
  })

  it('renders empty text when there are no sections', () => {
    render(<ExpandableEvidencePanel model={{ sections: [], emptyText: 'Nothing yet.' }} />)
    expect(screen.getByText('Nothing yet.')).toBeTruthy()
  })
})

describe('ConfidenceIndicator', () => {
  it('exposes an accessible label', () => {
    render(<ConfidenceIndicator confidence="high" />)
    expect(screen.getByLabelText('Confidence: high')).toBeTruthy()
  })
})

describe('VisualizationRenderer drill-down (explain)', () => {
  it('renders a disclosure button that is collapsed by default', () => {
    const { container } = render(<VisualizationRenderer model={trend} explain />)
    const button = screen.getByRole('button', { name: /show details for performance timeline/i })
    expect(button.getAttribute('aria-expanded')).toBe('false')

    const region = container.querySelector('[role="region"]')
    expect(region).not.toBeNull()
    expect(region?.hasAttribute('hidden')).toBe(true)
  })

  it('expands and collapses on click, toggling aria state and region visibility', () => {
    const { container } = render(<VisualizationRenderer model={trend} explain />)
    const button = screen.getByRole('button', { name: /show details/i })

    fireEvent.click(button)
    const expandedButton = screen.getByRole('button', { name: /hide details/i })
    expect(expandedButton.getAttribute('aria-expanded')).toBe('true')
    expect(container.querySelector('[role="region"]')?.hasAttribute('hidden')).toBe(false)

    fireEvent.click(expandedButton)
    expect(
      screen.getByRole('button', { name: /show details/i }).getAttribute('aria-expanded')
    ).toBe('false')
  })

  it('wires aria-controls to the region id', () => {
    const { container } = render(<VisualizationRenderer model={trend} explain />)
    const button = screen.getByRole('button', { name: /details/i })
    const controls = button.getAttribute('aria-controls')
    expect(controls).toBeTruthy()
    const region = container.querySelector('[role="region"]')
    expect(region?.getAttribute('id')).toBe(controls)
  })

  it('still renders a disclosure with evidence fallback for an empty model', () => {
    const emptyTrend: TrendSeries = { ...trend, empty: true, lines: [{ id: 'acc', label: 'Accuracy', points: [] }] }
    render(<VisualizationRenderer model={emptyTrend} explain />)
    const button = screen.getByRole('button', { name: /show details/i })
    fireEvent.click(button)
    expect(screen.getByText(/no sessions recorded yet/i)).toBeTruthy()
  })
})
