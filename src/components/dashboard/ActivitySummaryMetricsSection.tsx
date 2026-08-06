'use client'

import type { ActivitySummaryMetric } from '@/lib/analytics/activity-summary'
import {
  groupActivitySummaryMetrics,
  shouldRenderGroupedActivitySummary,
} from '@/lib/analytics/activity-summary/metric-groups'
import type { HabitActivitySummary } from '@/lib/analytics/activity-summary'

function MetricCell({
  metric,
  compact = false,
}: {
  metric: ActivitySummaryMetric
  compact?: boolean
}) {
  return (
    <div style={{ minWidth: 0 }}>
      <div
        style={{
          fontSize: compact ? 10 : 11,
          color: 'var(--muted-foreground)',
          lineHeight: 1.3,
          fontWeight: compact ? 600 : 400,
          letterSpacing: compact ? '0.03em' : undefined,
          textTransform: compact ? 'uppercase' : undefined,
        }}
      >
        {metric.label}
      </div>
      <div
        style={{
          fontWeight: 600,
          fontSize: compact ? 15 : 16,
          marginTop: compact ? 3 : 2,
          lineHeight: 1.2,
        }}
      >
        {metric.value}
      </div>
      {metric.sublabel ? (
        <div
          style={{
            fontSize: 11,
            color: 'var(--muted-foreground)',
            marginTop: 2,
            lineHeight: 1.3,
          }}
        >
          {metric.sublabel}
        </div>
      ) : null}
    </div>
  )
}

export function ActivitySummaryMetricsSection({
  summary,
  variant = 'default',
}: {
  summary: HabitActivitySummary
  variant?: 'default' | 'dashboard'
}) {
  const grouped = shouldRenderGroupedActivitySummary(summary)
  const isDashboard = variant === 'dashboard'

  return (
    <div style={{ gridColumn: '1 / -1', minWidth: 0 }}>
      <div style={isDashboard ? {
        color: 'var(--muted-foreground)',
        fontSize: 10,
        fontWeight: 600,
        letterSpacing: '0.04em',
        textTransform: 'uppercase',
      } : {
        color: 'var(--muted-foreground)',
        fontSize: 11,
        textTransform: 'uppercase',
        letterSpacing: '0.02em',
      }}
      >
        {summary.title}
      </div>
      {summary.subtitle ? (
        <div
          style={{
            color: 'var(--muted-foreground)',
            fontSize: isDashboard ? 11 : 12,
            marginTop: 4,
            lineHeight: 1.35,
          }}
        >
          {summary.subtitle}
        </div>
      ) : null}

      {grouped ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: isDashboard ? 8 : 10 }}>
          {groupActivitySummaryMetrics(summary.metrics).map((section) => (
            <div key={section.group}>
              {!isDashboard ? (
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: 'var(--muted-foreground)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.03em',
                    marginBottom: 6,
                  }}
                >
                  {section.label}
                </div>
              ) : null}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  gap: isDashboard ? '8px 12px' : '10px 14px',
                }}
              >
                {section.metrics.map((metric) => (
                  <MetricCell key={`${section.group}-${metric.label}`} metric={metric} compact={isDashboard} />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: isDashboard ? '8px 12px' : '10px 14px',
            marginTop: isDashboard ? 8 : 10,
          }}
        >
          {summary.metrics.map((metric) => (
            <MetricCell key={`${metric.label}-${metric.value}`} metric={metric} compact={isDashboard} />
          ))}
        </div>
      )}
    </div>
  )
}
