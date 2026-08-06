'use client'

import type { GoalHealthStoryLine } from '@/lib/goals/goal-health-evidence-presentation'
import { presentGoalHealthStoryPrefix } from '@/lib/goals/goal-health-evidence-presentation'

export function GoalHealthStoryList({
  lines,
  compact = false,
  maxLines,
}: {
  lines: readonly GoalHealthStoryLine[]
  compact?: boolean
  maxLines?: number
}) {
  if (lines.length === 0) {
    return null
  }

  const visibleLines = maxLines ? lines.slice(0, maxLines) : lines

  return (
    <div style={{ marginTop: compact ? 8 : 12 }}>
      <div
        style={{
          fontSize: compact ? 11 : 12,
          fontWeight: 700,
          letterSpacing: '0.04em',
          textTransform: 'uppercase',
          color: 'var(--muted-foreground)',
          marginBottom: 6,
        }}
      >
        Why
      </div>
      <ul
        style={{
          margin: 0,
          paddingLeft: 0,
          listStyle: 'none',
          display: 'grid',
          gap: compact ? 4 : 6,
        }}
      >
        {visibleLines.map((line) => (
          <li
            key={line.habitId}
            style={{
              fontSize: compact ? 12 : 13,
              lineHeight: 1.45,
              color:
                line.tone === 'attention'
                  ? '#dc2626'
                  : line.tone === 'positive'
                    ? 'var(--foreground)'
                    : 'var(--muted-foreground)',
            }}
          >
            <span aria-hidden style={{ marginRight: 6 }}>
              {presentGoalHealthStoryPrefix(line.tone)}
            </span>
            {line.text}
          </li>
        ))}
      </ul>
      {maxLines && lines.length > maxLines ? (
        <p style={{ margin: '6px 0 0', fontSize: 12, color: 'var(--muted-foreground)' }}>
          +{lines.length - maxLines} more habit{lines.length - maxLines === 1 ? '' : 's'} in this goal
        </p>
      ) : null}
    </div>
  )
}
