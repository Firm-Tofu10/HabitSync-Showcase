'use client'

import { useMemo, useState, type CSSProperties } from 'react'

import { ContentPanel } from '@/components/layout/ContentPanel'
import { usePersonalization } from '@/contexts/PersonalizationContext'
import { normalizePreviousDayCutoffTime } from '@/lib/logs'
import {
  COMMON_TIMEZONES,
  detectBrowserTimezone,
  isValidIanaTimezone,
  type UserProfile,
} from '@/lib/user-profile'

const fieldStyle: CSSProperties = {
  width: '100%',
  padding: '8px 10px',
  borderRadius: 6,
  border: '1px solid var(--border)',
  background: 'var(--surface)',
  fontSize: 14,
}

const labelStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 4,
  fontSize: 13,
}

export function TimeSettingsCard() {
  const { profile, updateProfile } = usePersonalization()
  const [showAdvanced, setShowAdvanced] = useState(false)
  const browserTimezone = useMemo(
    () => (typeof window !== 'undefined' ? detectBrowserTimezone() : 'UTC'),
    []
  )

  const timezoneValue = profile.timezone ?? ''
  const cutoffValue = normalizePreviousDayCutoffTime(profile.previousDayCutoffTime)

  const handleTimezoneChange = (nextTimezone: string) => {
    const trimmed = nextTimezone.trim()
    if (!trimmed) {
      updateProfile({ timezone: undefined })
      return
    }
    if (!isValidIanaTimezone(trimmed)) {
      return
    }
    updateProfile({ timezone: trimmed })
  }

  const handleCutoffChange = (nextCutoff: string) => {
    updateProfile({ previousDayCutoffTime: normalizePreviousDayCutoffTime(nextCutoff) })
  }

  return (
    <ContentPanel title="Time" style={{ marginTop: 20 }}>
      <section>
        <h4 style={{ margin: '0 0 10px', fontSize: 14, fontWeight: 700 }}>General</h4>
        <label style={{ ...labelStyle, maxWidth: 420 }}>
          Preferred time zone
          <select
            value={timezoneValue || ''}
            onChange={(event) => handleTimezoneChange(event.target.value)}
            style={fieldStyle}
          >
            <option value="">
              Suggested: {browserTimezone} (not saved until selected)
            </option>
            {COMMON_TIMEZONES.map((timezone) => (
              <option key={timezone} value={timezone}>
                {timezone}
              </option>
            ))}
            {timezoneValue &&
              !COMMON_TIMEZONES.includes(timezoneValue as (typeof COMMON_TIMEZONES)[number]) && (
                <option value={timezoneValue}>{timezoneValue}</option>
              )}
          </select>
        </label>
        <p style={{ margin: '8px 0 0', fontSize: 12, color: 'var(--muted-foreground)', maxWidth: 520 }}>
          Your saved time zone is never changed automatically. VPN, browser, or travel will not
          update it — change it here when needed.
        </p>
      </section>

      <button
        type="button"
        onClick={() => setShowAdvanced((current) => !current)}
        style={{
          marginTop: 16,
          padding: 0,
          border: 'none',
          background: 'transparent',
          color: 'var(--accent)',
          cursor: 'pointer',
          fontSize: 14,
          fontWeight: 600,
        }}
      >
        {showAdvanced ? 'Advanced ▲' : 'Advanced ▼'}
      </button>

      {showAdvanced && (
        <section style={{ marginTop: 14, maxWidth: 420 }}>
          <label style={labelStyle}>
            Default previous day before
            <input
              type="time"
              value={cutoffValue}
              step={60}
              onChange={(event) => handleCutoffChange(event.target.value)}
              style={fieldStyle}
            />
          </label>
          <p style={{ margin: '8px 0 0', fontSize: 12, color: 'var(--muted-foreground)' }}>
            Activities logged before this time will automatically default to yesterday&apos;s date.
            You can still change the date manually before saving.
          </p>
        </section>
      )}

      <SavedTimeSummary profile={profile} browserTimezone={browserTimezone} />
    </ContentPanel>
  )
}

function SavedTimeSummary({
  profile,
  browserTimezone,
}: {
  profile: UserProfile
  browserTimezone: string
}) {
  const effectiveTimezone = profile.timezone ?? `${browserTimezone} (suggested, not saved)`
  const cutoff = normalizePreviousDayCutoffTime(profile.previousDayCutoffTime)

  return (
    <div
      style={{
        marginTop: 16,
        paddingTop: 14,
        borderTop: '1px solid var(--border)',
        fontSize: 12,
        color: 'var(--muted-foreground)',
        display: 'grid',
        gap: 4,
      }}
    >
      <div>
        <strong style={{ color: 'var(--foreground)' }}>Active time zone:</strong>{' '}
        {effectiveTimezone}
      </div>
      <div>
        <strong style={{ color: 'var(--foreground)' }}>Late-night cutoff:</strong> {cutoff}
      </div>
    </div>
  )
}
