'use client'

import type { DailyCoachingSummary } from '@/lib/analytics/daily-coaching-summary'

type DailyCoachingSummaryViewProps = {
  summary: DailyCoachingSummary | null
}

export function DailyCoachingSummaryView({ summary }: DailyCoachingSummaryViewProps) {
  if (!summary) {
    return (
      <p style={{ fontSize: 14, color: 'var(--muted-foreground)', margin: 0 }}>
        Daily coaching summary will appear after sessions and coaching signals are available.
      </p>
    )
  }

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55 }}>{summary.primarySummary}</p>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
          gap: 10,
        }}
      >
        <SummaryList title="Today's wins" items={summary.todaysWins} empty="No wins detected yet." />
        <SummaryList
          title="Today's concerns"
          items={summary.todaysConcerns}
          empty="No major concerns."
        />
      </div>

      {summary.recommendedFocus && (
        <div style={{ fontSize: 13 }}>
          <strong>Recommended focus:</strong> {summary.recommendedFocus}
        </div>
      )}
    </div>
  )
}

function SummaryList({
  title,
  items,
  empty,
}: {
  title: string
  items: string[]
  empty: string
}) {
  return (
    <div
      style={{
        border: '1px solid var(--border)',
        borderRadius: 8,
        padding: '12px 14px',
        background: 'var(--surface-muted)',
      }}
    >
      <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 8 }}>{title}</div>
      {items.length === 0 ? (
        <p style={{ margin: 0, fontSize: 13, color: 'var(--muted-foreground)' }}>{empty}</p>
      ) : (
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.5 }}>
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
