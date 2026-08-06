'use client'

import type { CapacityEvent } from '@/lib/capacity'

/**
 * Compact "Jul 17" style label for the header indicator only.
 * Kept local (not shared) so the existing long-form capacity date
 * formatting used elsewhere (banner, schedule panel) is untouched.
 */
function formatVacationIndicatorDateLabel(dateKey: string): string {
  const date = new Date(`${dateKey}T12:00:00Z`)
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

/**
 * Presentation-only confirmation that Vacation Mode is currently active.
 * Consumes an already-resolved active vacation `CapacityEvent` — no new
 * vacation/date logic is introduced here.
 */
export function VacationModeHeaderIndicator({ event }: { event: CapacityEvent }) {
  const dateRange = `${formatVacationIndicatorDateLabel(event.startDate)} – ${formatVacationIndicatorDateLabel(event.endDate)}`

  return (
    <a
      href="#capacity-life-events"
      className="dashboard-vacation-indicator"
      aria-label={`Vacation Mode, ${dateRange}. View vacation settings.`}
      title={`Vacation Mode ${dateRange}`}
    >
      <span aria-hidden="true">🌴</span>
      <span>Vacation Mode</span>
      <span className="dashboard-vacation-indicator__dates">{dateRange}</span>
    </a>
  )
}
