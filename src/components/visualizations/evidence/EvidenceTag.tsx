'use client'

import { chartTheme } from '../theme'
import type { EvidenceTone } from './evidence-types'

const TONE_COLOR: Record<EvidenceTone, string> = {
  default: chartTheme.muted,
  accent: chartTheme.accent,
  positive: chartTheme.positive,
  warning: chartTheme.warning,
  negative: chartTheme.negative,
}

/** Small labeled pill for scenarios, categories, or qualitative markers. */
export function EvidenceTag({
  label,
  tone = 'default',
}: {
  label: string
  tone?: EvidenceTone
}) {
  const color = TONE_COLOR[tone]
  return (
    <span
      style={{
        display: 'inline-block',
        fontSize: 12,
        lineHeight: 1.4,
        color,
        border: `1px solid ${color}`,
        borderRadius: 6,
        padding: '2px 8px',
        background: 'transparent',
      }}
    >
      {label}
    </span>
  )
}
