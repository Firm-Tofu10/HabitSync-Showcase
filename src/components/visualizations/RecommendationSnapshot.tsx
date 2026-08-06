'use client'

import { memo } from 'react'

import type {
  RecommendationSnapshot as RecommendationSnapshotModel,
  RecommendationSnapshotItem,
} from '@/lib/visualization'

import { ChartEmpty, ChartLoading, chartStateFor } from './chart-shared'
import { chartTheme } from './theme'
import type { VisualizationDisplayProps } from './types'

export interface RecommendationSnapshotProps extends VisualizationDisplayProps {
  model: RecommendationSnapshotModel
}

const severityColor: Record<string, string> = {
  high: 'var(--error-foreground)',
  medium: 'var(--warning-foreground)',
  low: 'var(--muted-foreground)',
}

/**
 * Weakness Snapshot / recommendation cards.
 * Preserves engine order; compact mode emphasizes #1 next action + why.
 */
function RecommendationSnapshotComponent({
  model,
  loading,
  compact,
  ...rest
}: RecommendationSnapshotProps) {
  const state = chartStateFor({ loading }, model.empty === true || model.items.length === 0)

  if (state === 'loading') {
    return <ChartLoading height={compact ? 120 : 180} compact={compact} />
  }
  if (state === 'empty') {
    return (
      <ChartEmpty
        height={compact ? 120 : 180}
        compact={compact}
        message="No recommendations right now"
        hint="Nothing needs attention."
      />
    )
  }

  if (compact) {
    const [primary, ...restItems] = model.items
    return (
      <div style={{ display: 'grid', gap: 8, ...rest.style }}>
        {primary && (
          <RecommendationCard
            item={primary}
            index={0}
            compact
            emphasized
            ariaLabelPrefix={model.title}
          />
        )}
        {restItems.length > 0 && (
          <ol
            aria-label={`${model.title}: additional recommendations`}
            style={{
              listStyle: 'none',
              margin: 0,
              padding: 0,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))',
              gap: 8,
              alignItems: 'stretch',
            }}
          >
            {restItems.map((item, offset) => (
              <li key={item.categoryId} style={{ minWidth: 0 }}>
                <RecommendationCard item={item} index={offset + 1} compact />
              </li>
            ))}
          </ol>
        )}
      </div>
    )
  }

  return (
    <ol
      aria-label={`${model.title}: ${model.items.length} recommendations`}
      style={{
        listStyle: 'none',
        margin: 0,
        padding: 0,
        display: 'flex',
        flexWrap: 'wrap',
        gap: 12,
        alignItems: 'stretch',
        ...rest.style,
      }}
    >
      {model.items.map((item, index) => (
        <li key={item.categoryId} style={{ flex: '1 1 280px', minWidth: 0, maxWidth: '100%' }}>
          <RecommendationCard item={item} index={index} />
        </li>
      ))}
    </ol>
  )
}

function RecommendationCard({
  item,
  index,
  compact = false,
  emphasized = false,
  ariaLabelPrefix,
}: {
  item: RecommendationSnapshotItem
  index: number
  compact?: boolean
  emphasized?: boolean
  ariaLabelPrefix?: string
}) {
  const whyEvidence = item.evidence[0]
  const stats = [
    { label: 'Volume', value: item.suggestedRuns },
    { label: 'Fatigue', value: item.fatigueCost },
    ...(compact ? [{ label: 'Benefit', value: item.benefit }] : []),
  ].filter((stat) => stat.value != null && stat.value !== '')

  return (
    <article
      aria-label={
        ariaLabelPrefix
          ? `${ariaLabelPrefix} priority ${index + 1}: ${item.label}`
          : undefined
      }
      style={{
        height: '100%',
        border: `1px solid ${
          emphasized
            ? 'color-mix(in srgb, var(--accent) 45%, var(--border))'
            : chartTheme.border
        }`,
        borderLeft: `3px solid ${severityColor[item.severity ?? 'low']}`,
        borderRadius: 8,
        padding: compact ? (emphasized ? '12px 14px' : '8px 10px') : '12px 14px',
        background: emphasized ? chartTheme.surface : chartTheme.surfaceMuted,
        display: 'grid',
        gap: compact ? (emphasized ? 8 : 6) : 8,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
        <span
          style={{
            fontSize: 10,
            fontWeight: 700,
            color: emphasized ? chartTheme.foreground : chartTheme.muted,
            letterSpacing: 0.4,
          }}
        >
          {emphasized ? 'NEXT' : `#${index + 1}`} · {item.label.toUpperCase()}
        </span>
        <span style={{ flex: 1 }} />
        {item.severity && (
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: severityColor[item.severity],
            }}
          >
            {item.severity.toUpperCase()}
          </span>
        )}
      </div>

      {item.primaryScenario ? (
        <div style={{ display: 'grid', gap: 2 }}>
          <span style={{ fontSize: 10, color: chartTheme.muted, letterSpacing: 0.4 }}>
            {emphasized ? 'PRACTICE THIS' : 'RUN THIS'}
          </span>
          <span
            style={{
              fontSize: compact && !emphasized ? 14 : 15,
              fontWeight: 700,
              lineHeight: 1.25,
            }}
          >
            {item.primaryScenario}
          </span>
        </div>
      ) : (
        <span style={{ fontSize: 13, fontWeight: 700 }}>{item.label}</span>
      )}

      {stats.length > 0 && (
        <dl
          style={{
            margin: 0,
            display: 'grid',
            gridTemplateColumns: `repeat(${Math.min(stats.length, 3)}, minmax(0, 1fr))`,
            gap: compact ? 6 : 8,
          }}
        >
          {stats.map((stat) => (
            <PrescriptionStat key={stat.label} label={stat.label} value={stat.value} />
          ))}
        </dl>
      )}

      <p
        style={{
          margin: 0,
          fontSize: compact && !emphasized ? 12 : 12.5,
          lineHeight: 1.45,
          color: chartTheme.muted,
        }}
      >
        <span style={{ fontWeight: 650, color: chartTheme.foreground }}>Why: </span>
        {item.headline}
      </p>

      {emphasized && whyEvidence && whyEvidence !== item.headline && (
        <p
          style={{
            margin: 0,
            fontSize: 11,
            lineHeight: 1.4,
            color: chartTheme.muted,
          }}
        >
          From earlier signals: {whyEvidence}
        </p>
      )}

      {!compact && item.benefit && (
        <span
          style={{
            justifySelf: 'start',
            fontSize: 11,
            fontWeight: 600,
            padding: '2px 8px',
            borderRadius: 999,
            border: `1px solid ${chartTheme.border}`,
            color: chartTheme.foreground,
          }}
        >
          Goal: {item.benefit}
        </span>
      )}

      {item.suggestedScenarios.length > 1 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          <span style={{ fontSize: 10, color: chartTheme.muted, letterSpacing: 0.4 }}>
            ALSO:
          </span>
          {item.suggestedScenarios.slice(1, compact ? 3 : undefined).map((scenario) => (
            <span
              key={scenario}
              style={{
                fontSize: 11,
                padding: '2px 8px',
                borderRadius: 999,
                border: `1px solid ${chartTheme.border}`,
                color: chartTheme.muted,
              }}
            >
              {scenario}
            </span>
          ))}
        </div>
      )}
    </article>
  )
}

function PrescriptionStat({
  label,
  value,
}: {
  label: string
  value?: string
}) {
  return (
    <div style={{ display: 'grid', gap: 1 }}>
      <dt style={{ fontSize: 10, color: chartTheme.muted, letterSpacing: 0.4 }}>
        {label.toUpperCase()}
      </dt>
      <dd
        style={{
          margin: 0,
          fontSize: 13,
          fontWeight: 700,
          color: chartTheme.foreground,
        }}
      >
        {value}
      </dd>
    </div>
  )
}

export const RecommendationSnapshot = memo(RecommendationSnapshotComponent)
