'use client'

import type { VisualizationSeverity } from '@/lib/visualization'

import { chartTheme } from '../theme'
import { EvidenceMetricRow } from './EvidenceMetricRow'
import { EvidenceTag } from './EvidenceTag'
import type { EvidenceSectionModel, EvidenceTone } from './evidence-types'

const SEVERITY_TONE: Record<VisualizationSeverity, EvidenceTone> = {
  high: 'negative',
  medium: 'warning',
  low: 'default',
}

/** A titled block of coaching evidence: metrics, bullets, and tags. */
export function EvidenceSection({ section }: { section: EvidenceSectionModel }) {
  const severityTone: EvidenceTone | undefined = section.severity
    ? SEVERITY_TONE[section.severity]
    : undefined

  return (
    <section style={{ display: 'grid', gap: 6 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <h4
          style={{
            margin: 0,
            fontSize: 12,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: 0.4,
            color: chartTheme.foreground,
          }}
        >
          {section.title}
        </h4>
        {severityTone && section.severity && (
          <EvidenceTag label={section.severity} tone={severityTone} />
        )}
      </div>

      {section.description && (
        <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: chartTheme.muted }}>
          {section.description}
        </p>
      )}

      {section.metrics && section.metrics.length > 0 && (
        <div>
          {section.metrics.map((metric) => (
            <EvidenceMetricRow key={metric.label} metric={metric} />
          ))}
        </div>
      )}

      {section.bullets && section.bullets.length > 0 && (
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.5 }}>
          {section.bullets.map((bullet) => (
            <li key={bullet}>{bullet}</li>
          ))}
        </ul>
      )}

      {section.tags && section.tags.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {section.tags.map((tag) => (
            <EvidenceTag key={tag.label} label={tag.label} tone={tag.tone} />
          ))}
        </div>
      )}
    </section>
  )
}
