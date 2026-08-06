'use client'

import type { CSSProperties } from 'react'

import type { ConsistencyStreakResult } from '@/lib/consistency'
import {
  formatHierarchicalStreakAriaLabel,
  resolveHierarchicalStreakPresentation,
  resolveSharedStreakHierarchyPresentation,
  type HierarchicalStreakPresentation,
} from '@/lib/presentation/hierarchical-streak'

export type HierarchicalStreakSummaryProps = {
  consistencyStreak?: ConsistencyStreakResult | null
  activeStreak?: number
  /**
   * Precomputed presentation (e.g. Shared Streak hierarchy). When set,
   * consistencyStreak / activeStreak are ignored.
   */
  presentation?: HierarchicalStreakPresentation
  /** Qualified concept label — e.g. Shared Streak. Does not alter streak meaning. */
  qualifier?: string
  /** Compact multi-line stack (dashboard cards / overview stats). */
  compact?: boolean
  /** Single-line compactLabel only (hero sublabels, inline copy). */
  inline?: boolean
  style?: CSSProperties
}

/**
 * Sole React owner of canonical streak presentation (and Shared Streak layout reuse).
 * Always renders output from resolveHierarchicalStreakPresentation (or Shared adapter).
 */
export function HierarchicalStreakSummary({
  consistencyStreak,
  activeStreak = 0,
  presentation: presentationProp,
  qualifier,
  compact = false,
  inline = false,
  style,
}: HierarchicalStreakSummaryProps) {
  const presentation =
    presentationProp ??
    resolveHierarchicalStreakPresentation({
      consistencyStreak,
      activeStreak,
    })

  const ariaLabel = [
    qualifier,
    formatHierarchicalStreakAriaLabel(presentation),
  ]
    .filter(Boolean)
    .join(': ')

  if (inline) {
    return (
      <span
        style={{ fontVariantNumeric: 'tabular-nums', ...style }}
        aria-label={ariaLabel}
      >
        {qualifier ? `${qualifier} · ` : null}
        <span aria-hidden="true">{presentation.primaryIcon}</span> {presentation.compactLabel}
      </span>
    )
  }

  return (
    <div
      style={{
        display: 'grid',
        gap: compact ? 2 : 4,
        lineHeight: 1.35,
        fontVariantNumeric: 'tabular-nums',
        ...style,
      }}
      aria-label={ariaLabel}
    >
      {qualifier ? (
        <div
          style={{
            fontSize: compact ? 10 : 11,
            fontWeight: 700,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
            color: 'var(--muted-foreground)',
          }}
        >
          {qualifier}
        </div>
      ) : null}
      {presentation.levels.length === 0 ? (
        <div style={{ fontWeight: compact ? 600 : 700 }}>
          <span aria-hidden="true">{presentation.primaryIcon}</span> {presentation.compactLabel}
        </div>
      ) : (
        presentation.levels.map((entry) => (
          <div
            key={entry.unit}
            style={{
              fontWeight: entry.unit === presentation.levels[0]?.unit ? 700 : 600,
              fontSize: compact
                ? entry.unit === presentation.levels[0]?.unit
                  ? 13
                  : 12
                : undefined,
              color:
                entry.unit === presentation.levels[0]?.unit
                  ? 'var(--foreground)'
                  : 'var(--muted-foreground)',
            }}
          >
            <span aria-hidden="true">{entry.icon}</span> {entry.label}
          </div>
        ))
      )}
      {presentation.opportunityProgress ? (
        <div
          style={{
            marginTop: compact ? 2 : 4,
            fontSize: compact ? 11 : 13,
            fontWeight: 600,
            color: 'var(--muted-foreground)',
            letterSpacing: compact ? '0.02em' : undefined,
          }}
        >
          <span aria-hidden="true">{presentation.opportunityProgress.blocks}</span>{' '}
          {presentation.opportunityProgress.label}
        </div>
      ) : null}
    </div>
  )
}

/** Shared Streak layout via the canonical renderer (qualified, separate meaning). */
export function SharedHierarchicalStreakSummary(props: {
  sharedStreakLength: number
  periodUnit: 'day' | 'week'
  qualifier: string
  compact?: boolean
  inline?: boolean
  style?: CSSProperties
}) {
  const presentation = resolveSharedStreakHierarchyPresentation({
    sharedStreakLength: props.sharedStreakLength,
    periodUnit: props.periodUnit,
  })
  return (
    <HierarchicalStreakSummary
      presentation={presentation}
      qualifier={props.qualifier}
      compact={props.compact}
      inline={props.inline}
      style={props.style}
    />
  )
}
