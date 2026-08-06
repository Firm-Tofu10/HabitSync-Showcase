'use client'

import Link from 'next/link'
import { useEffect, useId, useState, type CSSProperties, type ReactNode } from 'react'

import { VacationSchedulePanel } from '@/components/capacity/VacationSchedulePanel'
import { DashboardHabitLogBridge } from '@/components/dashboard/DashboardHabitLogBridge'
import { CreateHabitForm } from '@/components/habits/CreateHabitForm'
import { TimeSettingsCard } from '@/components/settings/TimeSettingsCard'
import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import type { CapacityContext, CapacityEvent } from '@/lib/capacity'
import type { Database } from '@/lib/database.types'
import type { FocusRecommendation } from '@/lib/focus'
import { DASHBOARD_LEVEL_THREE_ACTIONS } from '@/lib/navigation/dashboard-interaction-policy'
import {
  resolveImportManualTarget,
  resolveQuickLogTarget,
  type QuickActionPanel,
} from '@/lib/presentation/quick-actions'

type HabitRow = Database['public']['Tables']['habits']['Row']

const cardStyle: CSSProperties = {
  padding: '10px 14px',
  borderRadius: 10,
  border: '1px solid var(--border)',
  background: 'var(--background)',
}

const actionRowStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 8,
}

const actionButtonStyle = (active: boolean, disabled = false): CSSProperties => ({
  padding: '4px 10px',
  borderRadius: 6,
  border: active
    ? '1px solid color-mix(in srgb, var(--accent) 45%, var(--border))'
    : '1px solid var(--border)',
  background: active
    ? 'color-mix(in srgb, var(--accent) 10%, var(--surface-muted))'
    : 'var(--surface-muted)',
  color: disabled ? 'var(--muted-foreground)' : 'var(--foreground)',
  fontSize: 12,
  fontWeight: 600,
  cursor: disabled ? 'not-allowed' : 'pointer',
  lineHeight: 1.3,
  textDecoration: 'none',
  display: 'inline-flex',
  alignItems: 'center',
  opacity: disabled ? 0.55 : 1,
})

const panelStyle: CSSProperties = {
  marginTop: 12,
  paddingTop: 12,
  borderTop: '1px solid var(--border)',
}

const linkAsButtonStyle = (disabled: boolean): CSSProperties => ({
  ...actionButtonStyle(false, disabled),
})

export type DashboardQuickActionsProps = {
  remainingFocus: readonly FocusRecommendation[]
  summaries: readonly HabitPlatformSummary[]
  userId: string
  habits: readonly HabitRow[]
  capacityEvents: readonly CapacityEvent[]
  capacityContext: CapacityContext
  onCapacityChanged: () => void
  onHabitsCreated: (habits: HabitRow[]) => void
  onLogged?: () => void
}

/**
 * Compact Quick Actions — launch existing workflows only.
 * Visually secondary to Today's Focus; sits under Today's Context.
 */
export function DashboardQuickActions({
  remainingFocus,
  summaries,
  userId,
  habits,
  capacityEvents,
  capacityContext,
  onCapacityChanged,
  onHabitsCreated,
  onLogged,
}: DashboardQuickActionsProps) {
  const titleId = useId()
  const [panel, setPanel] = useState<QuickActionPanel | null>(null)

  const quickLogTarget = resolveQuickLogTarget(remainingFocus)
  const aimTarget = resolveImportManualTarget(remainingFocus, summaries)

  useEffect(() => {
    const applyHash = () => {
      const hash = window.location.hash.replace(/^#/, '')
      if (hash === 'create-habit') {
        setPanel('newHabit')
      } else if (hash === 'capacity-life-events' || hash === 'todays-context-vacation') {
        setPanel('vacation')
      } else if (hash === 'todays-context-time' || hash === 'quick-actions-time') {
        setPanel('timeZone')
      } else if (hash === 'quick-log') {
        setPanel('quickLog')
      }
    }
    applyHash()
    window.addEventListener('hashchange', applyHash)
    return () => window.removeEventListener('hashchange', applyHash)
  }, [])

  const toggle = (next: QuickActionPanel) => {
    setPanel((current) => (current === next ? null : next))
  }

  let panelBody: ReactNode = null
  if (panel === 'vacation') {
    panelBody = (
      <div id="capacity-life-events">
        <VacationSchedulePanel
          userId={userId}
          habits={habits}
          events={capacityEvents}
          referenceDate={capacityContext.referenceDate}
          onChanged={onCapacityChanged}
        />
      </div>
    )
  } else if (panel === 'timeZone') {
    panelBody = <TimeSettingsCard />
  } else if (panel === 'newHabit') {
    panelBody = (
      <div id="create-habit">
        <CreateHabitForm
          userId={userId}
          existingHabits={[...habits]}
          onCreated={(nextHabits) => {
            onHabitsCreated(nextHabits)
            setPanel(null)
          }}
        />
      </div>
    )
  } else if (panel === 'quickLog') {
    if (!quickLogTarget) {
      panelBody = (
        <p style={{ margin: 0, fontSize: 13, color: 'var(--muted-foreground)' }}>
          Nothing left in Remaining Focus to log. Use habit cards below when you want
          optional logging.
        </p>
      )
    } else if (quickLogTarget.interactionLevel === 3) {
      panelBody = (
        <div style={{ display: 'grid', gap: 10 }}>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--muted-foreground)' }}>
            Fastest path for <strong>{quickLogTarget.habitName}</strong> is a session
            workflow:
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <Link href={quickLogTarget.importHref} style={linkAsButtonStyle(false)}>
              {DASHBOARD_LEVEL_THREE_ACTIONS.importSession}
            </Link>
            <Link href={quickLogTarget.manualHref} style={linkAsButtonStyle(false)}>
              {DASHBOARD_LEVEL_THREE_ACTIONS.manualSession}
            </Link>
          </div>
        </div>
      )
    } else {
      panelBody = (
        <div style={{ display: 'grid', gap: 8 }}>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--muted-foreground)' }}>
            Quick Log · {quickLogTarget.habitName}
          </p>
          <DashboardHabitLogBridge
            habitId={quickLogTarget.habitId}
            archetypeId={quickLogTarget.archetypeId}
            onLogged={() => {
              onLogged?.()
              setPanel(null)
            }}
          />
        </div>
      )
    }
  }

  return (
    <section id="quick-actions" aria-labelledby={titleId} style={cardStyle}>
      <h3
        id={titleId}
        style={{
          margin: '0 0 10px',
          fontSize: 12,
          fontWeight: 700,
          letterSpacing: '0.04em',
          textTransform: 'uppercase',
          color: 'var(--muted-foreground)',
        }}
      >
        Quick Actions
      </h3>

      <div style={actionRowStyle} role="toolbar" aria-label="Quick actions">
        <button
          type="button"
          style={actionButtonStyle(panel === 'quickLog', !quickLogTarget)}
          aria-expanded={panel === 'quickLog'}
          disabled={!quickLogTarget}
          title={
            quickLogTarget
              ? `Log ${quickLogTarget.habitName}`
              : 'No Remaining Focus habit to log'
          }
          onClick={() => toggle('quickLog')}
        >
          Quick Log
        </button>
        <button
          type="button"
          style={actionButtonStyle(panel === 'newHabit')}
          aria-expanded={panel === 'newHabit'}
          onClick={() => toggle('newHabit')}
        >
          + New Habit
        </button>
        <button
          type="button"
          style={actionButtonStyle(panel === 'vacation')}
          aria-expanded={panel === 'vacation'}
          onClick={() => toggle('vacation')}
        >
          Vacation
        </button>
        <button
          type="button"
          style={actionButtonStyle(panel === 'timeZone')}
          aria-expanded={panel === 'timeZone'}
          onClick={() => toggle('timeZone')}
        >
          Time Zone
        </button>
        {aimTarget ? (
          <Link href={aimTarget.importHref} style={linkAsButtonStyle(false)} title={aimTarget.habitName}>
            Import
          </Link>
        ) : (
          <button type="button" disabled style={actionButtonStyle(false, true)} title="No Aim habit">
            Import
          </button>
        )}
        {aimTarget ? (
          <Link href={aimTarget.manualHref} style={linkAsButtonStyle(false)} title={aimTarget.habitName}>
            Manual
          </Link>
        ) : (
          <button type="button" disabled style={actionButtonStyle(false, true)} title="No Aim habit">
            Manual
          </button>
        )}
      </div>

      {panelBody ? <div style={panelStyle}>{panelBody}</div> : null}
    </section>
  )
}
