'use client'

import { memo, useId, useState, type CSSProperties, type ReactNode } from 'react'

import type { VisualizationConfidence } from '@/lib/visualization'

import { chartTheme } from './theme'

export interface ChartCardProps {
  title: string
  subtitle?: string
  /** The single user question this visualization answers. */
  question?: string
  /** Optional confidence badge (e.g. readiness confidence). */
  confidence?: VisualizationConfidence
  /** Optional footer content (legends, notes). */
  footer?: ReactNode
  /** Show the expand affordance. */
  expandable?: boolean
  /**
   * Drill-down content revealed on expand (Phase 8D). When provided, the card
   * manages its own disclosure state and renders this below the chart body.
   */
  expandContent?: ReactNode
  /** Start expanded (uncontrolled). */
  defaultExpanded?: boolean
  /** Legacy hook: called on expand click when there is no `expandContent`. */
  onExpand?: () => void
  compact?: boolean
  fullWidth?: boolean
  className?: string
  style?: CSSProperties
  children: ReactNode
}

const confidenceStyles: Record<VisualizationConfidence, CSSProperties> = {
  high: { color: 'var(--success-border)', borderColor: 'var(--success-border)' },
  medium: { color: 'var(--warning-foreground)', borderColor: 'var(--warning-foreground)' },
  low: { color: 'var(--muted-foreground)', borderColor: 'var(--border)' },
}

/**
 * Standard container for any visualization. Provides title, subtitle, the
 * user question, an optional confidence badge, a functional expand/collapse
 * disclosure (Phase 8D), and an optional footer — so every chart presents
 * consistently and can reveal its supporting evidence.
 */
function ChartCardComponent({
  title,
  subtitle,
  question,
  confidence,
  footer,
  expandable = false,
  expandContent,
  defaultExpanded = false,
  onExpand,
  compact = false,
  fullWidth = false,
  className,
  style,
  children,
}: ChartCardProps) {
  const pad = compact ? '12px 14px' : '16px 18px'
  const panelId = useId()
  const [expanded, setExpanded] = useState(defaultExpanded)

  const canDisclose = expandable && Boolean(expandContent)
  const showAffordance = expandable

  const handleToggle = () => {
    if (expandContent) {
      setExpanded((value) => !value)
    }
    onExpand?.()
  }

  const affordanceLabel = canDisclose
    ? expanded
      ? `Hide details for ${title}`
      : `Show details for ${title}`
    : `Expand ${title}`

  const affordanceEnabled = canDisclose || Boolean(onExpand)

  return (
    <section
      className={className}
      style={{
        border: `1px solid ${chartTheme.border}`,
        borderRadius: 10,
        background: chartTheme.surface,
        color: chartTheme.foreground,
        padding: pad,
        width: fullWidth ? '100%' : undefined,
        display: 'flex',
        flexDirection: 'column',
        gap: compact ? 8 : 12,
        ...style,
      }}
    >
      <header style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h3
            style={{
              margin: 0,
              fontSize: compact ? 14 : 16,
              fontWeight: 700,
              lineHeight: 1.3,
            }}
          >
            {title}
          </h3>
          {subtitle && (
            <p
              style={{
                margin: '2px 0 0',
                fontSize: 12,
                color: chartTheme.muted,
              }}
            >
              {subtitle}
            </p>
          )}
          {question && (
            <p
              style={{
                margin: '4px 0 0',
                fontSize: 12,
                fontStyle: 'italic',
                color: chartTheme.muted,
              }}
            >
              <span aria-hidden>“</span>
              {question}
              <span aria-hidden>”</span>
            </p>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {confidence && (
            <span
              title={`Confidence: ${confidence}`}
              style={{
                fontSize: 11,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: 0.4,
                border: '1px solid',
                borderRadius: 999,
                padding: '2px 8px',
                whiteSpace: 'nowrap',
                ...confidenceStyles[confidence],
              }}
            >
              {confidence} confidence
            </span>
          )}
          {showAffordance && (
            <button
              type="button"
              onClick={handleToggle}
              disabled={!affordanceEnabled}
              aria-label={affordanceLabel}
              aria-expanded={canDisclose ? expanded : undefined}
              aria-controls={canDisclose ? panelId : undefined}
              title={canDisclose ? 'Show supporting evidence' : 'Expand (coming soon)'}
              style={{
                appearance: 'none',
                border: `1px solid ${chartTheme.border}`,
                background: chartTheme.surfaceMuted,
                color: chartTheme.muted,
                borderRadius: 6,
                width: 26,
                height: 26,
                cursor: affordanceEnabled ? 'pointer' : 'not-allowed',
                lineHeight: 1,
                fontSize: 13,
              }}
            >
              <span aria-hidden>{canDisclose ? (expanded ? '▾' : '▸') : '⤢'}</span>
            </button>
          )}
        </div>
      </header>

      <div>{children}</div>

      {expandContent && (
        <div
          id={panelId}
          role="region"
          aria-label={`${title} details`}
          hidden={!expanded}
          style={
            expanded
              ? {
                  borderTop: `1px solid ${chartTheme.border}`,
                  marginTop: 4,
                  paddingTop: 12,
                }
              : undefined
          }
        >
          {expandContent}
        </div>
      )}

      {footer && (
        <footer style={{ fontSize: 12, color: chartTheme.muted }}>{footer}</footer>
      )}
    </section>
  )
}

export const ChartCard = memo(ChartCardComponent)
