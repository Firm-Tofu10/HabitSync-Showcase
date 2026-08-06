'use client'

import { ChartCard } from '../ChartCard'
import { chartTheme } from '../theme'

const MAX_VISIBLE = 3

/**
 * "Today" card: wins, concerns, and recommended focus as scannable cards.
 * Shows up to three of each; the rest collapse into a native details toggle so
 * the summary stays glanceable while preserving every item.
 */
export function WinConcernCard({
  wins,
  concerns,
  focus,
  loading = false,
  compact = false,
  title = 'Today',
  question = 'What happened today?',
  emptyWins = 'No wins yet.',
  emptyConcerns = 'No major concerns.',
}: {
  wins: string[]
  concerns: string[]
  focus?: string
  loading?: boolean
  compact?: boolean
  title?: string
  question?: string
  emptyWins?: string
  emptyConcerns?: string
}) {
  return (
    <ChartCard title={title} question={question} compact={compact}>
      {loading ? (
        <p style={{ margin: 0, fontSize: 13, color: chartTheme.muted }}>Loading…</p>
      ) : (
        <div style={{ display: 'grid', gap: compact ? 8 : 12 }}>
          <div
            style={{
              display: 'grid',
              gap: compact ? 10 : 12,
              gridTemplateColumns: compact
                ? 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))'
                : '1fr',
              alignItems: 'start',
            }}
          >
            <ItemColumn
              label="Wins"
              items={wins}
              dotColor={chartTheme.positive}
              emptyText={emptyWins}
            />
            <ItemColumn
              label="Concerns"
              items={concerns}
              dotColor={chartTheme.warning}
              emptyText={emptyConcerns}
            />
          </div>
          {focus && (
            <div style={{ fontSize: compact ? 12 : 13, lineHeight: 1.45 }}>
              <strong>Recommended focus:</strong> {focus}
            </div>
          )}
        </div>
      )}
    </ChartCard>
  )
}

function ItemColumn({
  label,
  items,
  dotColor,
  emptyText,
}: {
  label: string
  items: string[]
  dotColor: string
  emptyText: string
}) {
  const visible = items.slice(0, MAX_VISIBLE)
  const overflow = items.slice(MAX_VISIBLE)

  return (
    <div>
      <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.4, color: chartTheme.muted, marginBottom: 6 }}>
        {label}
      </div>
      {items.length === 0 ? (
        <p style={{ margin: 0, fontSize: 13, color: chartTheme.muted }}>{emptyText}</p>
      ) : (
        <>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 4 }}>
            {visible.map((item) => (
              <Row key={item} text={item} dotColor={dotColor} />
            ))}
          </ul>
          {overflow.length > 0 && (
            <details style={{ marginTop: 6 }}>
              <summary style={{ cursor: 'pointer', fontSize: 12, color: chartTheme.muted }}>
                View {overflow.length} more
              </summary>
              <ul style={{ listStyle: 'none', margin: '6px 0 0', padding: 0, display: 'grid', gap: 4 }}>
                {overflow.map((item) => (
                  <Row key={item} text={item} dotColor={dotColor} />
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </div>
  )
}

function Row({ text, dotColor }: { text: string; dotColor: string }) {
  return (
    <li style={{ display: 'flex', gap: 8, fontSize: 13, lineHeight: 1.4 }}>
      <span aria-hidden style={{ width: 8, height: 8, borderRadius: '50%', background: dotColor, marginTop: 5, flexShrink: 0 }} />
      <span>{text}</span>
    </li>
  )
}
