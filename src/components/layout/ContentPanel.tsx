import type { CSSProperties, ReactNode } from 'react'

import type { DashboardSectionVariant } from './dashboard-layout'

const panelStyle: CSSProperties = {
  marginTop: 20,
  padding: 20,
  border: '1px solid var(--border)',
  borderRadius: 10,
  color: 'var(--foreground)',
}

const variantOverrides: Record<DashboardSectionVariant, CSSProperties> = {
  default: {},
  primary: { padding: '22px 24px', boxShadow: '0 1px 3px rgba(0,0,0,0.06)' },
  hero: { padding: '28px 32px', borderRadius: 12, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' },
  compact: { marginTop: 16, padding: '14px 18px' },
}

const variantTitleSize: Record<DashboardSectionVariant, number> = {
  default: 18,
  primary: 19,
  hero: 22,
  compact: 16,
}

export function ContentPanel({
  title,
  description,
  children,
  style,
  variant = 'default',
  className,
  id,
}: {
  title: string
  description?: string
  children: ReactNode
  style?: CSSProperties
  variant?: DashboardSectionVariant
  className?: string
  id?: string
}) {
  const variantClass =
    variant === 'hero'
      ? 'content-panel--hero'
      : variant === 'primary'
        ? 'content-panel--focus-primary'
        : ''

  return (
    <section
      id={id}
      className={[variantClass, className].filter(Boolean).join(' ') || undefined}
      style={{ ...panelStyle, ...variantOverrides[variant], ...style }}
    >
      <h2
        className="content-panel__title"
        style={{ marginTop: 0, fontSize: variantTitleSize[variant], fontWeight: 700 }}
      >
        {title}
      </h2>
      {description && (
        <p style={{ margin: '0 0 16px', fontSize: 14, color: 'var(--muted-foreground)' }}>
          {description}
        </p>
      )}
      {children}
    </section>
  )
}
