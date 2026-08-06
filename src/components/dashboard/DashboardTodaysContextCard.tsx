'use client'

import { useId, type CSSProperties } from 'react'

import type { CapacityContext } from '@/lib/capacity'
import {
  formatTodaysContextDate,
  presentTodaysContextCapacity,
  presentTodaysContextVacation,
} from '@/lib/presentation/todays-context'

const cardStyle: CSSProperties = {
  padding: '10px 14px',
  borderRadius: 10,
  border: '1px solid var(--border)',
  background: 'var(--surface-muted)',
}

const statusRowStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '6px 14px',
  fontSize: 13,
  lineHeight: 1.35,
  color: 'var(--foreground)',
}

const mutedStyle: CSSProperties = {
  color: 'var(--muted-foreground)',
  fontWeight: 500,
}

function StatusItem({
  label,
  value,
  emphasis,
}: {
  label: string
  value: string
  emphasis?: 'good' | 'warn' | 'neutral'
}) {
  const valueColor =
    emphasis === 'good'
      ? '#16a34a'
      : emphasis === 'warn'
        ? 'var(--accent)'
        : 'var(--foreground)'

  return (
    <span style={{ display: 'inline-flex', gap: 6, alignItems: 'baseline' }}>
      <span style={mutedStyle}>{label}</span>
      <span style={{ fontWeight: 600, color: valueColor }}>{value}</span>
    </span>
  )
}

export type DashboardTodaysContextCardProps = {
  referenceDate: string
  timezone: string
  capacityContext: CapacityContext
}

/**
 * Compact "today's operating context" status bar — presentation only.
 * Workflow launchers live in Quick Actions (beneath this card).
 */
export function DashboardTodaysContextCard({
  referenceDate,
  timezone,
  capacityContext,
}: DashboardTodaysContextCardProps) {
  const titleId = useId()
  const capacityLabel = presentTodaysContextCapacity(capacityContext)
  const vacation = presentTodaysContextVacation(capacityContext)
  const dateLabel = formatTodaysContextDate(referenceDate)

  return (
    <section id="todays-context" aria-labelledby={titleId} style={cardStyle}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          gap: 10,
          marginBottom: 8,
        }}
      >
        <h3
          id={titleId}
          style={{
            margin: 0,
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
            color: 'var(--muted-foreground)',
          }}
        >
          Today&apos;s Context
        </h3>
        <span style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>
          Operating context for this habit day
        </span>
      </div>

      <div style={statusRowStyle}>
        <StatusItem label="Date" value={dateLabel} />
        <StatusItem label="Time zone" value={timezone} />
        <StatusItem
          label="Capacity"
          value={capacityLabel}
          emphasis={capacityLabel === 'Normal' ? 'good' : 'warn'}
        />
        <StatusItem
          label="Vacation"
          value={vacation.label}
          emphasis={vacation.active ? 'warn' : 'neutral'}
        />
      </div>
    </section>
  )
}
