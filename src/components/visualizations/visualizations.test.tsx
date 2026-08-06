// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import type {
  BarSeries,
  CategoryHealthModel,
  DistributionSeries,
  HeatmapSeries,
  PerformanceSnapshot as PerformanceSnapshotModel,
  ReadinessSnapshot as ReadinessSnapshotModel,
  RecommendationSnapshot as RecommendationSnapshotModel,
  SkillProfileModel,
  TimelineSeries,
  TrendSeries,
} from '@/lib/visualization'

import { GaugeChart } from './GaugeChart'
import { LineChart } from './LineChart'
import { RadarChart } from './RadarChart'
import { VisualizationRenderer } from './VisualizationRenderer'

afterEach(cleanup)

const trend: TrendSeries = {
  kind: 'trend_series',
  id: 't',
  title: 'Performance Timeline',
  question: 'Am I improving?',
  unit: '%',
  lines: [
    {
      id: 'acc',
      label: 'Accuracy',
      points: [
        { x: '2026-06-01', y: 88 },
        { x: '2026-06-02', y: 90 },
      ],
    },
  ],
}

const bar: BarSeries = {
  kind: 'bar_series',
  id: 'b',
  title: 'Training Distribution',
  question: 'Where am I spending time?',
  bars: [
    { label: 'Tracking', value: 10, categoryId: 'tracking' },
    { label: 'Clicking', value: 5, categoryId: 'clicking' },
  ],
}

const distribution: DistributionSeries = {
  kind: 'distribution_series',
  id: 'd',
  title: 'Session Lengths',
  question: 'How long are my sessions?',
  total: 3,
  bins: [
    { label: '0–10', count: 1 },
    { label: '10–20', count: 2 },
  ],
}

const timeline: TimelineSeries = {
  kind: 'timeline_series',
  id: 'tl',
  title: 'Recent Sessions',
  question: 'What did my sessions look like?',
  events: [{ date: '2026-06-01', label: 'Studied algorithms', value: 45 }],
}

const heatmap: HeatmapSeries = {
  kind: 'heatmap_series',
  id: 'h',
  title: 'Consistency Calendar',
  question: 'Am I building the habit?',
  xLabels: ['2026-06-01'],
  yLabels: ['Mon', 'Tue'],
  maxValue: 2,
  cells: [
    { x: '2026-06-01', y: 'Mon', value: 2, intensity: 1, label: '2026-06-01' },
    { x: '2026-06-01', y: 'Tue', value: 0, intensity: 0, label: '2026-06-02' },
  ],
}

const categoryHealth: CategoryHealthModel = {
  kind: 'category_health',
  id: 'ch',
  title: 'Category Health',
  question: 'Which skills need work?',
  entries: [
    { categoryId: 'tracking', label: 'Tracking', score: 80, status: 'STABLE', trend: 'flat' },
    { categoryId: 'clicking', label: 'Clicking', score: 60, status: 'BELOW_BASELINE', trend: 'down', severity: 'high' },
    { categoryId: 'switching', label: 'Switching', score: 90, status: 'NEAR_PEAK', trend: 'up' },
  ],
}

const performance: PerformanceSnapshotModel = {
  kind: 'performance_snapshot',
  id: 'ps',
  title: 'Study Snapshot',
  question: 'How am I performing right now?',
  headlineValue: 'ON_TRACK',
  headlineLabel: 'Consistent study',
  metrics: [{ label: 'Weekly study', value: '300 min', trend: 'up' }],
}

const readiness: ReadinessSnapshotModel = {
  kind: 'readiness_snapshot',
  id: 'rs',
  title: 'Readiness',
  question: 'Am I ready to perform?',
  state: 'READY',
  score: 74,
  confidence: 'medium',
  evidence: ['Recent sessions trending up'],
  gauge: { min: 0, max: 100, value: 74 },
}

const recommendation: RecommendationSnapshotModel = {
  kind: 'recommendation_snapshot',
  id: 'rec',
  title: 'Weakness Snapshot',
  question: 'What should I train today?',
  items: [
    {
      categoryId: 'clicking',
      label: 'Clicking',
      headline: 'Clicking accuracy is slipping',
      priority: 1,
      severity: 'high',
      suggestedScenarios: ['1w6ts'],
      evidence: ['Accuracy: -4%'],
    },
  ],
}

const skillProfile: SkillProfileModel = {
  kind: 'skill_profile',
  id: 'sp',
  title: 'Skill Profile',
  question: 'What am I actually good at?',
  confidence: 'medium',
  balance: 'specialized',
  entries: [
    {
      categoryId: 'tracking',
      label: 'Tracking',
      score: 92,
      confidence: 'high',
      trend: 'up',
      metrics: [{ label: 'Career best', value: '95' }],
    },
    { categoryId: 'clicking', label: 'Clicking', score: 61, confidence: 'medium', trend: 'flat' },
    { categoryId: 'switching', label: 'Switching', score: 78, confidence: 'low', trend: 'down' },
  ],
}

describe('VisualizationRenderer selection', () => {
  it('renders a line chart for trend_series', () => {
    render(<VisualizationRenderer model={trend} card={false} />)
    expect(screen.getByRole('img', { name: /line chart/i })).toBeTruthy()
  })

  it('renders a bar chart for bar_series', () => {
    render(<VisualizationRenderer model={bar} card={false} />)
    expect(screen.getByRole('img', { name: /bar chart/i })).toBeTruthy()
  })

  it('renders a donut chart for distribution_series', () => {
    render(<VisualizationRenderer model={distribution} card={false} />)
    expect(screen.getByRole('img', { name: /donut chart/i })).toBeTruthy()
  })

  it('renders a timeline for timeline_series', () => {
    render(<VisualizationRenderer model={timeline} card={false} />)
    expect(screen.getByRole('list', { name: /Recent Sessions/i })).toBeTruthy()
    expect(screen.getByText('Studied algorithms')).toBeTruthy()
  })

  it('renders a calendar heatmap for heatmap_series', () => {
    render(<VisualizationRenderer model={heatmap} card={false} />)
    expect(screen.getByRole('img', { name: /consistency calendar/i })).toBeTruthy()
  })

  it('renders a radar for category_health', () => {
    render(<VisualizationRenderer model={categoryHealth} card={false} />)
    expect(screen.getByRole('img', { name: /radar chart/i })).toBeTruthy()
    expect(screen.getByText('Tracking')).toBeTruthy()
  })

  it('renders a summary card for performance_snapshot', () => {
    render(<VisualizationRenderer model={performance} card={false} />)
    expect(screen.getByText('ON_TRACK')).toBeTruthy()
    expect(screen.getByText('300 min')).toBeTruthy()
  })

  it('renders a gauge for readiness_snapshot', () => {
    render(<VisualizationRenderer model={readiness} card={false} />)
    expect(screen.getByRole('img', { name: /readiness/i })).toBeTruthy()
  })

  it('renders priority cards for recommendation_snapshot', () => {
    render(<VisualizationRenderer model={recommendation} card={false} />)
    expect(screen.getByRole('list', { name: /Weakness Snapshot/i })).toBeTruthy()
    expect(screen.getByText('Clicking accuracy is slipping')).toBeTruthy()
  })

  it('renders a radar + list for skill_profile', () => {
    render(<VisualizationRenderer model={skillProfile} card={false} />)
    expect(screen.getByRole('img', { name: /durable skill/i })).toBeTruthy()
    expect(screen.getByText('Tracking')).toBeTruthy()
    expect(screen.getByText('92%')).toBeTruthy()
  })
})

describe('ChartCard wrapping', () => {
  it('shows title and question when wrapped', () => {
    render(<VisualizationRenderer model={trend} />)
    expect(screen.getByText('Performance Timeline')).toBeTruthy()
    expect(screen.getByText(/Am I improving\?/)).toBeTruthy()
  })

  it('shows a confidence badge for readiness models', () => {
    render(<VisualizationRenderer model={readiness} />)
    expect(screen.getByText(/medium confidence/i)).toBeTruthy()
  })

  it('shows title, question, and confidence badge for skill_profile', () => {
    render(<VisualizationRenderer model={skillProfile} />)
    expect(screen.getByText('Skill Profile')).toBeTruthy()
    expect(screen.getByText(/What am I actually good at\?/)).toBeTruthy()
    expect(screen.getByText(/medium confidence/i)).toBeTruthy()
    expect(screen.getByText(/specialized skillset/i)).toBeTruthy()
  })
})

describe('empty / no-data states', () => {
  it('line chart shows empty state when there are no points', () => {
    const empty: TrendSeries = { ...trend, empty: true, lines: [{ id: 'acc', label: 'Accuracy', points: [] }] }
    render(<LineChart model={empty} />)
    expect(screen.getByText(/not enough data/i)).toBeTruthy()
  })

  it('bar chart shows empty state when there are no bars', () => {
    const empty: BarSeries = { ...bar, empty: true, bars: [] }
    render(<VisualizationRenderer model={empty} card={false} />)
    expect(screen.getByText(/not enough data/i)).toBeTruthy()
  })

  it('radar shows empty state with fewer than 3 categories', () => {
    const two: CategoryHealthModel = { ...categoryHealth, entries: categoryHealth.entries.slice(0, 2) }
    render(<RadarChart model={two} />)
    expect(screen.getByText(/not enough categories/i)).toBeTruthy()
  })

  it('renders loading skeleton when loading', () => {
    render(<LineChart model={trend} loading />)
    expect(screen.getByRole('status')).toBeTruthy()
  })

  it('skill profile shows empty state with no entries', () => {
    const empty: SkillProfileModel = { ...skillProfile, empty: true, entries: [] }
    render(<VisualizationRenderer model={empty} card={false} />)
    expect(screen.getByText(/no skill data yet/i)).toBeTruthy()
  })

  it('skill profile shows loading skeleton when loading', () => {
    render(<VisualizationRenderer model={skillProfile} card={false} loading />)
    expect(screen.getByRole('status')).toBeTruthy()
  })
})

describe('display props', () => {
  it('respects an explicit chart height (responsive sizing)', () => {
    render(<LineChart model={trend} height={300} />)
    const frame = screen.getByRole('img', { name: /line chart/i })
    expect(frame.style.height).toBe('300px')
  })

  it('gauge renders its value label', () => {
    render(<GaugeChart value={72} caption="ready" />)
    expect(screen.getByText('72')).toBeTruthy()
    expect(screen.getByText('ready')).toBeTruthy()
  })
})
