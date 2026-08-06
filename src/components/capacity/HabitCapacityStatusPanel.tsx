'use client'

import type { CapacityContext } from '@/lib/capacity'
import {
  presentCapacityEventTypeLabel,
  presentHabitCapacityDetailLine,
  resolveHabitCapacityState,
} from '@/lib/capacity'

export function HabitCapacityStatusPanel({
  habitId,
  capacityContext,
}: {
  habitId: string
  capacityContext: CapacityContext
}) {
  const state = resolveHabitCapacityState(habitId, capacityContext)
  if (!state.event) {
    return null
  }

  const detailLine = presentHabitCapacityDetailLine(state)
  const eventLabel = presentCapacityEventTypeLabel(state.event.type)

  return (
    <div
      style={{
        marginTop: 12,
        padding: '12px 14px',
        border: '1px solid var(--border)',
        borderRadius: 10,
        background: 'var(--surface-muted)',
      }}
    >
      <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'var(--muted-foreground)' }}>
        Current Capacity
      </div>
      <div style={{ marginTop: 4, fontSize: 15, fontWeight: 700 }}>{eventLabel}</div>
      {detailLine ? (
        <p style={{ margin: '6px 0 0', fontSize: 13, lineHeight: 1.45, color: 'var(--muted-foreground)' }}>
          {detailLine}
        </p>
      ) : null}
    </div>
  )
}
