'use client'

import {
  formatWarmupSequenceLine,
  type PersonalWarmupSummary,
} from '@/lib/training-intent/warmup-optimization'

type PersonalWarmupSummaryViewProps = {
  summary: PersonalWarmupSummary
  showDetails?: boolean
}

function formatReadyState(state: PersonalWarmupSummary['readyToPlay']['state']): string {
  switch (state) {
    case 'NOT_READY':
      return 'Not ready'
    case 'ALMOST_READY':
      return 'Almost ready'
    case 'READY':
      return 'Ready'
    case 'OVERWARMED':
      return 'Over-warmed'
  }
}

export function PersonalWarmupSummaryView({
  summary,
  showDetails = false,
}: PersonalWarmupSummaryViewProps) {
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>{summary.headline}</p>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
          gap: 10,
        }}
      >
        <Metric
          label="Ready to play"
          value={formatReadyState(summary.readyToPlay.state)}
        />
        <Metric
          label="Expected readiness"
          value={`${summary.sequence.estimatedReadinessScore}%`}
        />
        <Metric
          label="Sequence runs"
          value={String(summary.sequence.totalRuns)}
        />
        <Metric
          label="Stop after"
          value={`~${summary.diminishingReturns.recommendedStopPoint} run(s)`}
        />
      </div>

      {summary.sequence.steps.length > 0 && (
        <div
          style={{
            padding: '12px 14px',
            borderRadius: 8,
            border: '1px solid var(--border)',
            background: 'var(--surface-muted)',
            fontSize: 14,
          }}
        >
          <div style={{ fontWeight: 700, marginBottom: 8 }}>
            Recommended warm-up sequence
          </div>
          <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
            {summary.sequence.steps.map((step) => (
              <li key={`${step.scenarioName}-${step.category}`}>
                {formatWarmupSequenceLine(step)}
              </li>
            ))}
          </ul>
        </div>
      )}

      {summary.readyToPlay.explanations.length > 0 && (
        <div style={{ fontSize: 13, color: 'var(--muted-foreground)' }}>
          {summary.readyToPlay.explanations[0]}
        </div>
      )}

      {summary.diminishingReturns.warnings.length > 0 && (
        <div
          style={{
            padding: '10px 12px',
            borderRadius: 8,
            border: '1px solid var(--border)',
            fontSize: 13,
            color: 'var(--muted-foreground)',
          }}
        >
          {summary.diminishingReturns.warnings[0]}
        </div>
      )}

      {showDetails && (
        <div style={{ fontSize: 13 }}>
          <div style={{ fontWeight: 700, marginBottom: 8 }}>Top warm-up scenarios</div>
          <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
            {summary.topScenarios.map((scenario) => (
              <li key={scenario.scenarioName}>
                {scenario.scenarioName}: {scenario.effectivenessScore}/100 (
                {scenario.sampleBlockCount} blocks)
              </li>
            ))}
          </ul>

          {summary.intentAdaptation.guidanceLines.length > 0 && (
            <>
              <div style={{ fontWeight: 700, margin: '12px 0 8px' }}>
                Intent guidance
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
                {summary.intentAdaptation.guidanceLines.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        border: '1px solid var(--border)',
        borderRadius: 8,
        padding: '10px 12px',
        background: 'var(--surface-muted)',
      }}
    >
      <div style={{ fontSize: 11, color: 'var(--muted-foreground)', fontWeight: 600 }}>
        {label}
      </div>
      <div style={{ fontSize: 16, fontWeight: 700, marginTop: 4, textTransform: 'capitalize' }}>
        {value}
      </div>
    </div>
  )
}
