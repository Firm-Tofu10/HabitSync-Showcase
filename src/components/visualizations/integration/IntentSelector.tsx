'use client'

import type { TrainingIntent } from '@/lib/training-intent'

/**
 * Compact training-intent selector. Presentation control only — it sets the
 * intent used by existing analytics; it does not change any calculation.
 */
export function IntentSelector({
  intents,
  active,
  aliases,
  onChange,
  label = 'Training intent',
  hint,
  compact = false,
}: {
  intents: readonly TrainingIntent[]
  active: TrainingIntent
  aliases?: Partial<Record<TrainingIntent, string>>
  onChange: (intent: TrainingIntent) => void
  label?: string
  /** Optional one-line context under the control (presentation only). */
  hint?: string
  compact?: boolean
}) {
  return (
    <div style={{ display: 'grid', gap: hint ? 4 : 0 }}>
      <div
        role="group"
        aria-label={label}
        style={{ display: 'flex', alignItems: 'center', gap: compact ? 6 : 8, flexWrap: 'wrap' }}
      >
        <span
          style={{
            fontSize: compact ? 11 : 12,
            color: 'var(--muted-foreground)',
            fontWeight: 600,
          }}
        >
          {label}
        </span>
        {intents.map((intent) => {
          const selected = intent === active
          return (
            <button
              key={intent}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(intent)}
              style={{
                padding: compact ? '4px 10px' : '6px 12px',
                borderRadius: 8,
                border: selected ? '2px solid var(--accent)' : '1px solid var(--border)',
                background: selected ? 'var(--surface)' : 'transparent',
                color: 'var(--foreground)',
                cursor: 'pointer',
                fontWeight: selected ? 700 : 500,
                fontSize: compact ? 12 : 13,
              }}
            >
              {aliases?.[intent] ?? intent}
            </button>
          )
        })}
      </div>
      {hint && (
        <p
          style={{
            margin: 0,
            fontSize: 11,
            color: 'var(--muted-foreground)',
            lineHeight: 1.35,
          }}
        >
          {hint}
        </p>
      )}
    </div>
  )
}
