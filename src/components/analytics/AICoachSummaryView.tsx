'use client'

import type { AugmentedCoachNarrative } from '@/lib/human-performance'

type AICoachSummaryViewProps = {
  narratives: AugmentedCoachNarrative[]
}

export function AICoachSummaryView({ narratives }: AICoachSummaryViewProps) {
  const top = narratives[0]
  if (!top) {
    return (
      <p style={{ fontSize: 14, color: 'var(--muted-foreground)', margin: 0 }}>
        AI coach summary will appear when coaching insights are available.
      </p>
    )
  }

  return (
    <div
      style={{
        border: '1px solid var(--border)',
        background: 'var(--surface)',
        borderRadius: 8,
        padding: '14px 16px',
      }}
    >
      <div style={{ fontSize: 12, color: 'var(--muted-foreground)', marginBottom: 6 }}>
        Confidence: {top.confidence}
      </div>
      <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>{top.title}</div>
      <p style={{ margin: '0 0 8px', fontSize: 14 }}>{top.summary}</p>
      <div style={{ fontSize: 13, color: 'var(--muted-foreground)' }}>
        <strong>Recommended focus:</strong> {top.recommendationSummary}
      </div>
    </div>
  )
}
