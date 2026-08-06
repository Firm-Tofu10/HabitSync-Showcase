'use client'

import { chartTheme } from '../theme'
import { ConfidenceIndicator } from './ConfidenceIndicator'
import { EvidenceSection } from './EvidenceSection'
import type { EvidenceModel } from './evidence-types'

/**
 * Renders a structured evidence model — the content revealed when a ChartCard
 * is expanded. It consumes already-computed coaching/analytics evidence; it
 * performs no calculations of its own.
 */
export function ExpandableEvidencePanel({ model }: { model: EvidenceModel }) {
  const hasContent = Boolean(model.summary) || model.sections.length > 0

  if (!hasContent) {
    return (
      <p style={{ margin: 0, fontSize: 13, color: chartTheme.muted }}>
        {model.emptyText ?? 'No supporting evidence available yet.'}
      </p>
    )
  }

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      {(model.summary || model.confidence) && (
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
          {model.summary && (
            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, flex: 1, minWidth: 200 }}>
              {model.summary}
            </p>
          )}
          {model.confidence && <ConfidenceIndicator confidence={model.confidence} />}
        </div>
      )}

      {model.sections.map((section, index) => (
        <EvidenceSection key={`${section.title}-${index}`} section={section} />
      ))}
    </div>
  )
}
