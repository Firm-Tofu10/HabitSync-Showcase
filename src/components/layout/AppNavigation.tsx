'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'

export type BreadcrumbItem = {
  label: string
  href?: string
}

export function AppBrand({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="app-brand" aria-label="HabitSync dashboard">
      Habit<span className="app-brand__accent">Sync</span>
    </Link>
  )
}

export function BreadcrumbNav({ items }: { items: readonly BreadcrumbItem[] }) {
  if (items.length === 0) {
    return null
  }

  return (
    <nav aria-label="Breadcrumb" className="app-breadcrumb">
      {items.map((item, index) => {
        const isLast = index === items.length - 1

        return (
          <span key={`${item.label}-${index}`} className="app-breadcrumb__segment">
            {index > 0 ? <span className="app-breadcrumb__separator">/</span> : null}
            {item.href && !isLast ? (
              <Link href={item.href} className="app-breadcrumb__link">
                {item.label}
              </Link>
            ) : (
              <span className="app-breadcrumb__current" aria-current={isLast ? 'page' : undefined}>
                {item.label}
              </span>
            )}
          </span>
        )
      })}
    </nav>
  )
}

export function BackNavLink({
  href,
  label,
}: {
  href: string
  label: string
}) {
  return (
    <Link href={href} className="app-back-link">
      ← {label}
    </Link>
  )
}

type AppPageShellProps = {
  children: ReactNode
  variant?: 'dashboard' | 'goals'
  breadcrumbs?: readonly BreadcrumbItem[]
  backLink?: { href: string; label: string }
}

export function AppPageShell({
  children,
  variant = 'dashboard',
  breadcrumbs,
  backLink,
}: AppPageShellProps) {
  const maxWidthClass =
    variant === 'dashboard' ? 'app-page-shell--dashboard' : 'app-page-shell--goals'

  return (
    <div className={`app-page-shell ${maxWidthClass}`}>
      {backLink ? (
        <div className="app-page-shell__back">
          <BackNavLink href={backLink.href} label={backLink.label} />
        </div>
      ) : null}
      {breadcrumbs && breadcrumbs.length > 0 ? (
        <div className="app-page-shell__breadcrumb">
          <BreadcrumbNav items={breadcrumbs} />
        </div>
      ) : null}
      {children}
    </div>
  )
}
