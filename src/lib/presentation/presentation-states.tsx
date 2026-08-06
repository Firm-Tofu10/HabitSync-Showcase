import Link from 'next/link'
import type { ReactNode } from 'react'

import { PRESENTATION_TERMINOLOGY } from './terminology'

const mutedStyle = {
  margin: 0,
  fontSize: 14,
  color: 'var(--muted-foreground)',
} as const

export function PresentationLoadingState({
  message = PRESENTATION_TERMINOLOGY.loading,
}: {
  message?: string
}) {
  return <p style={mutedStyle} role="status">{message}</p>
}

export function PresentationEmptyState({
  message = PRESENTATION_TERMINOLOGY.noData,
}: {
  message?: string
}) {
  return <p style={mutedStyle}>{message}</p>
}

export function PresentationErrorState({
  message,
  retryLabel,
  onRetry,
}: {
  message: string
  retryLabel?: string
  onRetry?: () => void
}) {
  return (
    <div className="presentation-error-state" role="alert">
      <p style={{ margin: 0, fontSize: 14, color: 'var(--error-foreground)' }}>{message}</p>
      {onRetry ? (
        <button type="button" className="presentation-error-state__retry" onClick={onRetry}>
          {retryLabel ?? 'Try again'}
        </button>
      ) : null}
    </div>
  )
}

export function PresentationGuidedEmptyState({
  title,
  message,
  actionLabel,
  actionHref,
  onAction,
}: {
  title: string
  message: string
  actionLabel: string
  actionHref?: string
  onAction?: () => void
}) {
  return (
    <div className="presentation-guided-empty">
      <h3 className="presentation-guided-empty__title">{title}</h3>
      <p className="presentation-guided-empty__message">{message}</p>
      {actionHref ? (
        <Link href={actionHref} className="presentation-guided-empty__action">
          {actionLabel}
        </Link>
      ) : onAction ? (
        <button type="button" className="presentation-guided-empty__action" onClick={onAction}>
          {actionLabel}
        </button>
      ) : null}
    </div>
  )
}

export function PresentationSection({
  children,
  gap = 16,
}: {
  children: ReactNode
  gap?: number
}) {
  return <div style={{ display: 'grid', gap }}>{children}</div>
}
