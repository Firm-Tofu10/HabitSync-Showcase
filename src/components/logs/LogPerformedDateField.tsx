'use client'

import { useLoggingPerformedDateDefaults } from '@/hooks/useLoggingPerformedDateDefaults'
import { backdateBounds, type UserTimeSettings } from '@/lib/logs'

const inputStyle = {
  width: '100%',
  padding: '8px 10px',
  borderRadius: 8,
  border: '1px solid var(--border)',
  background: 'var(--background)',
  color: 'var(--foreground)',
  fontSize: 14,
  marginTop: 4,
} as const

export interface LogPerformedDateFieldProps {
  value: string
  onChange: (dateKey: string) => void
  /**
   * Calendar today in the user's home timezone (validation max).
   * When omitted, resolved from saved time settings via {@link useLoggingPerformedDateDefaults}.
   */
  calendarTodayDateKey?: string
  /**
   * @deprecated Use {@link calendarTodayDateKey}. Must be calendar today, never the
   * late-night default performed date.
   */
  referenceDate?: string
  timeSettings?: UserTimeSettings
  disabled?: boolean
  id?: string
}

/**
 * Native date picker for when an activity happened (performedAt day).
 *
 * Defaults are set by the parent from CTC Habit Day (`defaultPerformedDate`); this field
 * always validates against calendar today so users can select the real calendar day
 * even before the late-night cutoff.
 */
export function LogPerformedDateField({
  value,
  onChange,
  calendarTodayDateKey: calendarTodayDateKeyProp,
  referenceDate,
  timeSettings: timeSettingsProp,
  disabled,
  id = 'log-performed-date',
}: LogPerformedDateFieldProps) {
  const defaults = useLoggingPerformedDateDefaults()
  const calendarTodayDateKey =
    calendarTodayDateKeyProp ?? referenceDate ?? defaults.calendarTodayDateKey
  const timeSettings = timeSettingsProp ?? defaults.settings
  const bounds = backdateBounds(calendarTodayDateKey, timeSettings)

  return (
    <div>
      <label htmlFor={id} style={{ fontSize: 13, fontWeight: 600 }}>
        Date
      </label>
      <input
        id={id}
        type="date"
        value={value}
        min={bounds.min}
        max={bounds.max}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        style={inputStyle}
      />
      <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--muted-foreground)' }}>
        When the activity happened (up to 14 days ago).
      </p>
    </div>
  )
}
