import type { CSSProperties } from 'react'

/** Shared dashboard presentation tokens — UI only, no engine behavior. */

export const DASHBOARD_SECTION_GAP = 20
export const DASHBOARD_CARD_GRID_GAP = 10
export const DASHBOARD_CARD_MIN_WIDTH = 300

export const dashboardSectionStyles = {
  default: {
    padding: '16px 18px',
    borderRadius: 12,
    border: '1px solid var(--border)',
    background: 'var(--surface-muted)',
  },
  focus: {
    padding: '18px 20px',
    borderRadius: 12,
    border: '1px solid color-mix(in srgb, var(--accent) 22%, var(--border))',
    background: 'color-mix(in srgb, var(--accent) 4%, var(--surface-muted))',
  },
  accent: {
    padding: '14px 16px',
    borderRadius: 12,
    border: '1px solid color-mix(in srgb, var(--accent) 24%, var(--border))',
    background: 'color-mix(in srgb, var(--accent) 6%, var(--surface-muted))',
  },
  card: {
    padding: '12px 14px',
    borderRadius: 12,
    border: '1px solid var(--border)',
    background: 'var(--background)',
  },
} as const satisfies Record<string, CSSProperties>

export const dashboardEyebrowStyle: CSSProperties = {
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: '0.04em',
  textTransform: 'uppercase',
  color: 'var(--muted-foreground)',
  marginBottom: 8,
}

export const dashboardSectionTitleStyle: CSSProperties = {
  margin: 0,
  fontSize: 20,
  fontWeight: 700,
  letterSpacing: '-0.01em',
  lineHeight: 1.25,
}

export const dashboardSectionSubtitleStyle: CSSProperties = {
  margin: '4px 0 0',
  fontSize: 13,
  color: 'var(--muted-foreground)',
  lineHeight: 1.45,
}

export const dashboardHabitGridStyle: CSSProperties = {
  display: 'grid',
  gap: DASHBOARD_CARD_GRID_GAP,
  gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${DASHBOARD_CARD_MIN_WIDTH}px), 1fr))`,
}

export const dashboardMetaLineStyle: CSSProperties = {
  margin: '6px 0 0',
  fontSize: 13,
  color: 'var(--muted-foreground)',
  lineHeight: 1.45,
}

export const dashboardBadgeStyles = {
  completed: {
    fontSize: 10,
    fontWeight: 700,
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
    color: '#16a34a',
  },
  muted: {
    fontSize: 10,
    fontWeight: 600,
    letterSpacing: '0.02em',
    color: 'var(--muted-foreground)',
  },
  accent: {
    fontSize: 10,
    fontWeight: 700,
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
    color: 'var(--accent)',
  },
} as const satisfies Record<string, CSSProperties>

export const dashboardLinkStyle: CSSProperties = {
  fontSize: 13,
  fontWeight: 600,
  color: 'var(--accent)',
  textDecoration: 'none',
  flexShrink: 0,
}
