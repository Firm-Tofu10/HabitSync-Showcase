'use client'

import type { CSSProperties, ReactNode } from 'react'

/**
 * Responsive grid for visualization cards.
 * Auto-fits columns: three-up on desktop, two-up on tablet, one-up on mobile
 * (driven purely by available width via `minmax`).
 */
export function VisualizationGrid({
  children,
  minColWidth = 320,
  gap = 16,
  style,
}: {
  children: ReactNode
  minColWidth?: number
  /** Grid gap in px (default 16). Prefer tighter gaps in dense Overview sections. */
  gap?: number
  style?: CSSProperties
}) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${minColWidth}px), 1fr))`,
        gap,
        alignItems: 'start',
        ...style,
      }}
    >
      {children}
    </div>
  )
}
