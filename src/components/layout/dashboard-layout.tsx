import type { CSSProperties, ReactNode } from 'react'

/** Shared overview dashboard layout primitives (UI only — no calculation changes). */

export const dashboardStyles = {
  dashboard: {
    width: '100%',
  } satisfies CSSProperties,
  hero: {
    marginBottom: 8,
    padding: '24px 28px',
    borderRadius: 12,
    border: '1px solid var(--border)',
    background:
      'linear-gradient(135deg, var(--surface-muted) 0%, var(--surface) 55%, var(--surface-muted) 100%)',
  } satisfies CSSProperties,
  statStrip: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '12px 24px',
    marginTop: 16,
    paddingTop: 16,
    borderTop: '1px solid var(--border)',
    fontSize: 14,
  } satisfies CSSProperties,
  primaryGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
    gap: 20,
    marginTop: 20,
  } satisfies CSSProperties,
  secondaryGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
    gap: 16,
    marginTop: 20,
  } satisfies CSSProperties,
} as const

export type DashboardSectionVariant = 'default' | 'primary' | 'hero' | 'compact'

export function OverviewDashboard({ children }: { children: ReactNode }) {
  return (
    <div className="overview-dashboard" style={dashboardStyles.dashboard}>
      {children}
    </div>
  )
}

export function DashboardHero({
  children,
  innerClassName,
}: {
  children: ReactNode
  /** Optional modifier class for the inner grid/flex row (e.g. to reserve a centered slot). */
  innerClassName?: string
}) {
  return (
    <section className="dashboard-hero" style={dashboardStyles.hero}>
      <div className={['dashboard-hero-inner', innerClassName].filter(Boolean).join(' ')}>
        {children}
      </div>
    </section>
  )
}

export function DashboardStatStrip({
  children,
  inline = true,
}: {
  children: ReactNode
  inline?: boolean
}) {
  return (
    <div
      className={`dashboard-stat-strip${inline ? ' dashboard-stat-strip--inline' : ''}`}
      style={inline ? undefined : dashboardStyles.statStrip}
    >
      {children}
    </div>
  )
}

export function DashboardStat({
  label,
  value,
  emphasis,
  compact = true,
}: {
  label: string
  value: ReactNode
  emphasis?: boolean
  compact?: boolean
}) {
  return (
    <div className={compact ? 'dashboard-stat dashboard-stat--compact' : 'dashboard-stat'}>
      <div className="dashboard-stat__label" style={{ fontSize: 12, color: 'var(--muted-foreground)', marginBottom: 2 }}>
        {label}
      </div>
      <div
        className="dashboard-stat__value"
        style={{ fontSize: emphasis ? 20 : 16, fontWeight: emphasis ? 700 : 600 }}
      >
        {value}
      </div>
    </div>
  )
}

export function DashboardPrimaryGrid({ children }: { children: ReactNode }) {
  return (
    <div className="dashboard-primary-grid" style={dashboardStyles.primaryGrid}>
      {children}
    </div>
  )
}

export function DashboardSecondaryGrid({ children }: { children: ReactNode }) {
  return (
    <div className="dashboard-secondary-grid" style={dashboardStyles.secondaryGrid}>
      {children}
    </div>
  )
}

/** Groups Daily Coaching + Priorities + Intent for responsive focus layout. */
export function DashboardFocusZone({ children }: { children: ReactNode }) {
  return <div className="dashboard-focus-zone">{children}</div>
}

/** Wraps secondary panels (e.g. AI Coach) for ultra-wide 2-column layout. */
export function DashboardSecondaryZone({ children }: { children: ReactNode }) {
  return <div className="dashboard-secondary-zone">{children}</div>
}

export function DashboardBadge({
  label,
  color,
}: {
  label: string
  color: string
}) {
  return (
    <span
      style={{
        display: 'inline-block',
        padding: '5px 12px',
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 700,
        color: '#fff',
        background: color,
      }}
    >
      {label}
    </span>
  )
}

export function DashboardMetricHero({
  value,
  unit,
  sublabel,
  progressPercent,
  clampProgressBar = true,
}: {
  value: ReactNode
  unit?: string
  sublabel?: string
  progressPercent?: number
  /** When false, the bar still caps at 100% width but labels may exceed 100%. */
  clampProgressBar?: boolean
}) {
  const barWidth =
    progressPercent !== undefined
      ? Math.min(100, Math.max(0, progressPercent))
      : undefined
  const displayPercent =
    progressPercent !== undefined
      ? clampProgressBar
        ? Math.min(100, Math.max(0, progressPercent))
        : progressPercent
      : undefined

  return (
    <div className="dashboard-metric-hero">
      <div
        className="dashboard-metric-hero__value"
        style={{ fontSize: 42, fontWeight: 800, lineHeight: 1.1, letterSpacing: '-0.02em' }}
      >
        {value}
        {unit && (
          <span style={{ fontSize: 18, fontWeight: 500, color: 'var(--muted-foreground)', marginLeft: 8 }}>
            {unit}
          </span>
        )}
      </div>
      {sublabel && (
        <p style={{ margin: '8px 0 0', fontSize: 15, color: 'var(--muted-foreground)' }}>{sublabel}</p>
      )}
      {barWidth !== undefined && (
        <div
          className="dashboard-metric-hero__progress"
          style={{
            height: 12,
            borderRadius: 999,
            background: 'var(--border)',
            overflow: 'hidden',
            marginTop: 14,
          }}
        >
          <div
            style={{
              width: `${barWidth}%`,
              height: '100%',
              background: (displayPercent ?? barWidth) >= 100 ? '#16a34a' : 'var(--accent)',
              transition: 'width 0.2s ease',
            }}
          />
        </div>
      )}
    </div>
  )
}
