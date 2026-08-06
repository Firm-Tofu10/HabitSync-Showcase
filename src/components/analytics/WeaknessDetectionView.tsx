'use client'

import { EvidenceList } from '@/components/analytics/EvidenceList'
import {
  formatScenarioCategoryLabel,
  getScenarioCategoryColor,
  isDisplayableScenarioCategory,
} from '@/lib/analytics/classification'
import type { WeaknessFinding, WeaknessSeverity } from '@/lib/analytics/weakness-findings'

type WeaknessDetectionViewProps = {
  findings: WeaknessFinding[]
}

function severityColor(severity: WeaknessSeverity): string {
  switch (severity) {
    case 'high':
      return 'var(--error-foreground)'
    case 'medium':
      return '#f59e0b'
    case 'low':
      return 'var(--muted-foreground)'
  }
}

function formatSeverity(severity: WeaknessSeverity): string {
  return severity.charAt(0).toUpperCase() + severity.slice(1)
}

function WeaknessCard({ finding }: { finding: WeaknessFinding }) {
  return (
    <article
      style={{
        padding: '14px 16px',
        borderRadius: 8,
        border: '1px solid var(--border)',
        background: 'var(--surface)',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '8px 12px',
          marginBottom: 10,
        }}
      >
        <span
          style={{
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: '0.06em',
            color: 'var(--muted-foreground)',
          }}
        >
          Priority {finding.priority}
        </span>
        <span
          style={{
            fontSize: 13,
            fontWeight: 700,
            color: getScenarioCategoryColor(finding.category),
          }}
        >
          {formatScenarioCategoryLabel(finding.category)}
        </span>
        <span
          style={{
            fontSize: 12,
            fontWeight: 700,
            color: severityColor(finding.severity),
          }}
        >
          {formatSeverity(finding.severity)}
        </span>
      </div>

      <div style={{ fontSize: 13, marginBottom: 10 }}>
        <strong>Reasons:</strong>
        <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
          {finding.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      </div>

      <EvidenceList items={finding.evidence} title="Evidence" />
    </article>
  )
}

export function WeaknessDetectionView({ findings }: WeaknessDetectionViewProps) {
  const visibleFindings = findings.filter((finding) =>
    isDisplayableScenarioCategory(finding.category)
  )

  if (visibleFindings.length === 0) {
    return (
      <p style={{ fontSize: 14, color: 'var(--muted-foreground)', margin: 0 }}>
        No category weaknesses detected. Keep practicing across your skill categories.
      </p>
    )
  }

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {visibleFindings.map((finding) => (
        <WeaknessCard key={finding.category} finding={finding} />
      ))}
    </div>
  )
}
