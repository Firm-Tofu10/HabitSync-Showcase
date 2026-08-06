import type { LogDisplayRecord } from '@/lib/analytics/types'
import {
  formatLogDisplayTimestamp,
  formatLogSourceBadgeLabel,
  getLogDisplayMetrics,
  getLogSourceBadgeStyle,
} from '@/lib/analytics/log-display'

type LogSessionRowProps = {
  log: LogDisplayRecord
}

export function LogSessionRow({ log }: LogSessionRowProps) {
  const sourceBadge = getLogSourceBadgeStyle(log.source)
  const metrics = getLogDisplayMetrics(log)

  return (
    <li
      style={{
        padding: '14px 16px',
        marginBottom: 10,
        borderRadius: 8,
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        color: 'var(--foreground)',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px 12px',
          marginBottom: 10,
        }}
      >
        <time
          dateTime={log.performedAt}
          style={{
            fontSize: 13,
            fontWeight: 600,
            color: 'var(--muted-foreground)',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {formatLogDisplayTimestamp(log)}
        </time>
        <span
          style={{
            display: 'inline-block',
            padding: '3px 10px',
            borderRadius: 999,
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            background: sourceBadge.background,
            border: sourceBadge.border,
            color: sourceBadge.color,
          }}
        >
          {formatLogSourceBadgeLabel(log.source)}
        </span>
      </div>

      <div
        style={{
          fontSize: 16,
          fontWeight: 700,
          lineHeight: 1.3,
          marginBottom: 12,
          color: 'var(--foreground)',
        }}
      >
        {log.scenarioName ?? 'Unlisted drill'}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
          gap: 10,
        }}
      >
        {metrics.map((metric) => (
          <div
            key={metric.label}
            style={{
              padding: '10px 12px',
              borderRadius: 6,
              background: 'var(--surface-muted)',
              border: '1px solid var(--border)',
              minWidth: 0,
            }}
          >
            <div
              style={{
                fontSize: 11,
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
                color: 'var(--muted-foreground)',
                marginBottom: 4,
              }}
            >
              {metric.label}
            </div>
            <div
              style={{
                fontSize: 15,
                fontWeight: 600,
                fontVariantNumeric: 'tabular-nums',
                color: 'var(--foreground)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {metric.value}
            </div>
          </div>
        ))}
      </div>
    </li>
  )
}
