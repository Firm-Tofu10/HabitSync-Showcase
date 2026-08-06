import type { LogDisplayRecord } from './types'

export type LogMetricCell = {
  label: string
  value: string
}

/** Format when the activity happened for the logs list. */
export function formatLogDisplayTimestamp(log: LogDisplayRecord): string {
  const performedAt = log.performedAt
  const date = new Date(performedAt)

  return `${date.toLocaleDateString(undefined, {
    month: '2-digit',
    day: '2-digit',
    year: 'numeric',
  })} ${date.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })}`
}

/** Format when the log was entered (audit/history). */
export function formatLogLoggedAt(log: LogDisplayRecord): string | null {
  if (!log.loggedAt) {
    return null
  }
  const date = new Date(log.loggedAt)
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** Format a numeric log metric for display. */
export function formatLogMetricValue(
  value: number | null,
  options: { unit?: '%' | null; digits?: number } = {}
): string {
  if (value === null) {
    return '—'
  }

  const digits = options.digits ?? (Number.isInteger(value) ? 0 : 2)
  const formatted = digits === 0 ? String(value) : value.toFixed(digits)

  if (options.unit === '%') {
    return `${formatted}%`
  }

  return formatted
}

/** Human-readable import source label. */
export function formatLogSourceLabel(source: string): string {
  switch (source) {
    case 'kovaaks':
      return 'Kovaaks'
    case 'aim_lab':
      return 'Aim Lab'
    case 'aim_beast':
      return 'Aim Beast'
    case 'manual':
      return 'Manual'
    case 'developer':
      return 'Developer'
    default:
      return source
  }
}

/** Uppercase badge label for the logs list. */
export function formatLogSourceBadgeLabel(source: string): string {
  return formatLogSourceLabel(source).toUpperCase()
}

/** Metric cells for imported or manual log rows. */
export function getLogDisplayMetrics(log: LogDisplayRecord): LogMetricCell[] {
  return [
    { label: 'Score', value: formatLogMetricValue(log.score) },
    {
      label: 'Accuracy',
      value: formatLogMetricValue(log.accuracy, { unit: '%', digits: 2 }),
    },
    { label: 'Kills', value: formatLogMetricValue(log.kills) },
    { label: 'Misses', value: formatLogMetricValue(log.misses) },
  ]
}

/** CSS variables for source badges (dark-mode compatible). */
export function getLogSourceBadgeStyle(source: string): {
  background: string
  border: string
  color: string
} {
  switch (source) {
    case 'kovaaks':
      return {
        background: 'var(--accent-subtle, var(--surface-muted))',
        border: '1px solid var(--accent)',
        color: 'var(--accent)',
      }
    case 'manual':
      return {
        background: 'var(--surface-muted)',
        border: '1px solid var(--border)',
        color: 'var(--muted-foreground)',
      }
    default:
      return {
        background: 'var(--surface-muted)',
        border: '1px solid var(--border)',
        color: 'var(--foreground)',
      }
  }
}
