'use client'

import type { CSSProperties, ReactNode } from 'react'

import { dashboardSectionStyles } from '@/lib/presentation/dashboard-ui'

type DashboardSectionVariant = keyof typeof dashboardSectionStyles

export function DashboardSection({
  children,
  variant = 'default',
  className,
  style,
  'aria-label': ariaLabel,
}: {
  children: ReactNode
  variant?: DashboardSectionVariant
  className?: string
  style?: CSSProperties
  'aria-label'?: string
}) {
  return (
    <section
      aria-label={ariaLabel}
      className={className ? `dashboard-section ${className}` : 'dashboard-section'}
      style={{ ...dashboardSectionStyles[variant], ...style }}
    >
      {children}
    </section>
  )
}
