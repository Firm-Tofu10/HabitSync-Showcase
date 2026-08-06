'use client'

import { formatEvidenceBullet, type EvidenceItem } from '@/lib/analytics/evidence-format'

export function EvidenceList({
  items,
  title = 'Supporting evidence',
}: {
  items: EvidenceItem[]
  title?: string
}) {
  if (items.length === 0) {
    return null
  }

  return (
    <div style={{ fontSize: 13 }}>
      <strong>{title}</strong>
      <ul
        style={{
          margin: '6px 0 0',
          paddingLeft: 18,
          color: 'var(--muted-foreground)',
          lineHeight: 1.5,
        }}
      >
        {items.map((item) => (
          <li key={`${item.label}-${item.value}`}>{formatEvidenceBullet(item)}</li>
        ))}
      </ul>
    </div>
  )
}
