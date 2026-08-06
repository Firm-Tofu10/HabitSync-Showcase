'use client'

import { EvidenceList } from '@/components/analytics/EvidenceList'
import {
  formatScenarioCategoryLabel,
  getScenarioCategoryColor,
  isDisplayableScenarioCategory,
} from '@/lib/analytics/classification'
import type { CoachingInsight } from '@/lib/analytics/coaching-insights'
import type { CoachingAttributionSupplement } from '@/lib/human-performance'

type CoachingInsightsViewProps = {
  insights: CoachingInsight[]
  attributionSupplements?: CoachingAttributionSupplement[]
}

function priorityColor(priority: CoachingInsight['priority']): string {
  switch (priority) {
    case 'high':
      return 'var(--error-foreground)'
    case 'medium':
      return '#f59e0b'
    case 'low':
      return 'var(--muted-foreground)'
  }
}

function formatPriority(priority: CoachingInsight['priority']): string {
  return priority.charAt(0).toUpperCase() + priority.slice(1)
}

export function CoachingInsightsView({
  insights,
  attributionSupplements = [],
}: CoachingInsightsViewProps) {
  const supplementByInsight = new Map(
    attributionSupplements.map((supplement) => [supplement.insightId, supplement])
  )
  const visibleInsights = insights.filter((insight) =>
    isDisplayableScenarioCategory(insight.category)
  )

  if (visibleInsights.length === 0) {
    return (
      <p style={{ fontSize: 14, color: 'var(--muted-foreground)', margin: 0 }}>
        No coaching insights yet. Keep importing sessions to build coaching context.
      </p>
    )
  }

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {visibleInsights.map((insight, index) => (
        <article
          key={insight.insightId}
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
              Priority {index + 1}
            </span>
            <span
              style={{
                fontSize: 13,
                fontWeight: 700,
                color: getScenarioCategoryColor(insight.category),
              }}
            >
              {formatScenarioCategoryLabel(insight.category)}
            </span>
            <span
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: priorityColor(insight.priority),
              }}
            >
              {formatPriority(insight.priority)}
            </span>
          </div>

          <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 6 }}>
            {insight.title}
          </div>
          <p style={{ margin: '0 0 10px', fontSize: 13 }}>{insight.summary}</p>

          {supplementByInsight.get(insight.insightId) && (
            <div
              style={{
                marginBottom: 10,
                padding: '8px 10px',
                borderRadius: 6,
                background: 'var(--surface-muted)',
                fontSize: 12,
              }}
            >
              <strong>Possible contributing factors:</strong>{' '}
              {supplementByInsight.get(insight.insightId)?.possibleContributors.join(', ')}
              <br />
              <span style={{ color: 'var(--muted-foreground)' }}>
                Confidence: {supplementByInsight.get(insight.insightId)?.confidence}.{' '}
                {supplementByInsight.get(insight.insightId)?.disclaimer}
              </span>
            </div>
          )}

          <div style={{ fontSize: 13 }}>
            <EvidenceList items={insight.evidence} title="Evidence" />
          </div>
        </article>
      ))}
    </div>
  )
}
