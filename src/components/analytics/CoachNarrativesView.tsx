'use client'

import { EvidenceList } from '@/components/analytics/EvidenceList'
import type { CoachNarrative } from '@/lib/analytics/ai-coaching'

type CoachNarrativesViewProps = {
  narratives: CoachNarrative[]
}

export function CoachNarrativesView({ narratives }: CoachNarrativesViewProps) {
  if (narratives.length === 0) {
    return (
      <p style={{ fontSize: 14, color: 'var(--muted-foreground)', margin: 0 }}>
        No detailed coach narratives are available yet.
      </p>
    )
  }

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {narratives.map((narrative) => (
        <article
          key={narrative.narrativeId}
          style={{
            border: '1px solid var(--border)',
            borderRadius: 8,
            background: 'var(--surface)',
            padding: '12px 14px',
          }}
        >
          <div style={{ fontSize: 15, fontWeight: 700, margin: '0 0 6px' }}>
            {narrative.title}
          </div>
          <p style={{ margin: '0 0 8px', fontSize: 13 }}>{narrative.explanation}</p>
          <div style={{ fontSize: 13, marginBottom: 8 }}>
            <strong>Recommended focus:</strong> {narrative.recommendationSummary}
          </div>
          <EvidenceList
            items={[
              ...narrative.supportingEvidence,
              { label: 'Confidence', value: narrative.confidence },
            ]}
          />
        </article>
      ))}
    </div>
  )
}
