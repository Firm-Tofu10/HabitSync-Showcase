'use client'

import type { ReactNode } from 'react'

import { NotTodayOutcomeControl } from '@/components/logging/NotTodayOutcomeControl'

/**
 * Shared presentation shell: primary logging action, then Not Today.
 * Used by Dashboard Remaining Focus and Habit Overview pages for parity.
 */
export function LoggingWithNotToday({
  children,
  onLogged,
  compact = true,
}: {
  children: ReactNode
  onLogged?: () => void
  compact?: boolean
}) {
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {children}
      <div
        style={{
          borderTop: '1px solid var(--border)',
          paddingTop: 10,
        }}
      >
        <NotTodayOutcomeControl onLogged={onLogged} compact={compact} />
      </div>
    </div>
  )
}
