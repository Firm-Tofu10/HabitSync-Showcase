'use client'

import { useState, type CSSProperties } from 'react'

import { ContentPanel } from '@/components/layout/ContentPanel'
import { DashboardBadge } from '@/components/layout/dashboard-layout'
import { ImperialHeightInputs } from '@/components/profile/ImperialHeightInputs'
import { usePersonalization } from '@/contexts/PersonalizationContext'
import { getProfileFieldLabel } from '@/lib/personalization'
import {
  convertHeightForUnitChange,
  type ActivityLevel,
  type PreferredUnits,
  type ProfileClimate,
  type ProfileHumidity,
  type UserProfile,
  type UserSex,
} from '@/lib/user-profile'

const STATUS_COLORS: Record<string, string> = {
  'Basic Profile Complete': '#2563eb',
  'Personalization Ready': '#16a34a',
  'Advanced Profile Enabled': '#7c3aed',
}

export function ProfileSummaryCard() {
  const { profile, context, updateProfile } = usePersonalization()
  const { completeness, statusMessages } = context
  const [showAdvanced, setShowAdvanced] = useState(false)

  const missingFields = completeness.isAdvancedProfileEnabled
    ? completeness.basicMissingFields
    : completeness.missingFields

  return (
    <ContentPanel title="Profile & Personalization" variant="primary" style={{ marginTop: 20 }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '8px 12px',
        }}
      >
        {statusMessages.length === 0 ? (
          <DashboardBadge label="Incomplete" color="#64748b" />
        ) : (
          statusMessages.map((message) => (
            <DashboardBadge
              key={message}
              label={`${message}${message.includes('Complete') || message.includes('Ready') ? ' ✓' : ''}`}
              color={STATUS_COLORS[message] ?? '#64748b'}
            />
          ))
        )}
      </div>

      <div style={{ marginTop: 10, maxWidth: 360 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'baseline',
            gap: 8,
            fontSize: 12,
            color: 'var(--muted-foreground)',
          }}
        >
          <span>Profile completeness</span>
          <span style={{ fontWeight: 700, color: 'var(--foreground)' }}>
            {completeness.basicPercentComplete}%
          </span>
        </div>
        <ProgressBar percent={completeness.basicPercentComplete} />
      </div>

      <button
        type="button"
        onClick={() => setShowAdvanced((current) => !current)}
        style={{
          marginTop: 14,
          padding: 0,
          border: 'none',
          background: 'transparent',
          color: 'var(--accent)',
          cursor: 'pointer',
          fontSize: 14,
          fontWeight: 600,
        }}
      >
        {showAdvanced ? 'Advanced profile ▲' : 'Advanced profile ▼'}
      </button>

      {showAdvanced && (
        <div style={{ marginTop: 14 }}>
          {missingFields.length > 0 && (
            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 12, color: 'var(--muted-foreground)', marginBottom: 6 }}>
                Missing fields
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
                {missingFields.map((field) => (
                  <li key={field}>{getProfileFieldLabel(field)}</li>
                ))}
              </ul>
            </div>
          )}

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              marginBottom: 14,
              fontSize: 14,
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={profile.advancedProfileEnabled === true}
              onChange={(event) =>
                updateProfile({ advancedProfileEnabled: event.target.checked })
              }
            />
            Enable advanced profile fields
          </label>

          <ProfileQuickForm profile={profile} onUpdate={updateProfile} />
        </div>
      )}
    </ContentPanel>
  )
}

function ProgressBar({ percent }: { percent: number }) {
  return (
    <div
      style={{
        marginTop: 6,
        height: 6,
        borderRadius: 999,
        background: 'var(--border)',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          width: `${percent}%`,
          height: '100%',
          background: 'var(--accent, #2563eb)',
        }}
      />
    </div>
  )
}

function ProfileQuickForm({
  profile,
  onUpdate,
}: {
  profile: UserProfile
  onUpdate: (partial: Partial<UserProfile>) => void
}) {
  const handleUnitChange = (nextUnits: PreferredUnits) => {
    if (nextUnits === profile.preferredUnits) {
      return
    }

    onUpdate({
      preferredUnits: nextUnits,
      height: convertHeightForUnitChange(profile.height, profile.preferredUnits, nextUnits),
    })
  }

  return (
    <form
      style={{
        marginTop: 0,
        paddingTop: 14,
        borderTop: '1px solid var(--border)',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))',
        gap: 12,
      }}
      onSubmit={(event) => event.preventDefault()}
    >
      <label style={labelStyle}>
        Weight
        <input
          type="number"
          min={1}
          value={profile.weight ?? ''}
          placeholder={profile.preferredUnits === 'imperial' ? 'lbs' : 'kg'}
          onChange={(event) =>
            onUpdate({
              weight: event.target.value ? Number(event.target.value) : undefined,
            })
          }
          style={fieldStyle}
        />
      </label>

      {profile.preferredUnits === 'imperial' ? (
        <ImperialHeightInputs
          height={profile.height}
          onHeightChange={(height) => onUpdate({ height })}
        />
      ) : (
        <label style={labelStyle}>
          Height (cm)
          <input
            type="number"
            min={1}
            value={profile.height ?? ''}
            placeholder="cm"
            onChange={(event) =>
              onUpdate({
                height: event.target.value ? Number(event.target.value) : undefined,
              })
            }
            style={fieldStyle}
          />
        </label>
      )}

      <label style={labelStyle}>
        Age
        <input
          type="number"
          min={1}
          value={profile.age ?? ''}
          onChange={(event) =>
            onUpdate({ age: event.target.value ? Number(event.target.value) : undefined })
          }
          style={fieldStyle}
        />
      </label>

      <label style={labelStyle}>
        Sex
        <select
          value={profile.sex ?? ''}
          onChange={(event) =>
            onUpdate({ sex: (event.target.value || undefined) as UserSex | undefined })
          }
          style={fieldStyle}
        >
          <option value="">Select…</option>
          <option value="male">Male</option>
          <option value="female">Female</option>
          <option value="other">Other</option>
          <option value="prefer_not_to_say">Prefer not to say</option>
        </select>
      </label>

      <label style={labelStyle}>
        Activity level
        <select
          value={profile.activityLevel ?? ''}
          onChange={(event) =>
            onUpdate({
              activityLevel: (event.target.value || undefined) as ActivityLevel | undefined,
            })
          }
          style={fieldStyle}
        >
          <option value="">Select…</option>
          <option value="low">Low</option>
          <option value="moderate">Moderate</option>
          <option value="high">High</option>
        </select>
      </label>

      <label style={labelStyle}>
        Preferred units
        <select
          value={profile.preferredUnits}
          onChange={(event) => handleUnitChange(event.target.value as PreferredUnits)}
          style={fieldStyle}
        >
          <option value="metric">Metric</option>
          <option value="imperial">Imperial</option>
        </select>
      </label>

      {profile.advancedProfileEnabled && (
        <>
          <label style={labelStyle}>
            Body fat %
            <input
              type="number"
              min={1}
              max={100}
              value={profile.bodyFatPercent ?? ''}
              onChange={(event) =>
                onUpdate({
                  bodyFatPercent: event.target.value ? Number(event.target.value) : undefined,
                })
              }
              style={fieldStyle}
            />
          </label>

          <label style={labelStyle}>
            Lean mass
            <input
              type="number"
              min={1}
              value={profile.leanMass ?? ''}
              placeholder={profile.preferredUnits === 'imperial' ? 'lbs' : 'kg'}
              onChange={(event) =>
                onUpdate({
                  leanMass: event.target.value ? Number(event.target.value) : undefined,
                })
              }
              style={fieldStyle}
            />
          </label>

          <label style={labelStyle}>
            Altitude
            <input
              type="number"
              min={0}
              value={profile.altitude ?? ''}
              placeholder={profile.preferredUnits === 'imperial' ? 'ft' : 'm'}
              onChange={(event) =>
                onUpdate({
                  altitude: event.target.value ? Number(event.target.value) : undefined,
                })
              }
              style={fieldStyle}
            />
          </label>

          <label style={labelStyle}>
            Climate
            <select
              value={profile.climate ?? ''}
              onChange={(event) =>
                onUpdate({
                  climate: (event.target.value || undefined) as ProfileClimate | undefined,
                })
              }
              style={fieldStyle}
            >
              <option value="">Select…</option>
              <option value="temperate">Temperate</option>
              <option value="hot">Hot</option>
              <option value="cold">Cold</option>
              <option value="humid">Humid</option>
            </select>
          </label>

          <label style={labelStyle}>
            Humidity
            <select
              value={profile.humidity ?? ''}
              onChange={(event) =>
                onUpdate({
                  humidity: (event.target.value || undefined) as ProfileHumidity | undefined,
                })
              }
              style={fieldStyle}
            >
              <option value="">Select…</option>
              <option value="low">Low</option>
              <option value="moderate">Moderate</option>
              <option value="high">High</option>
            </select>
          </label>

          <label style={labelStyle}>
            Avg workout (min)
            <input
              type="number"
              min={1}
              value={profile.averageWorkoutDurationMinutes ?? ''}
              onChange={(event) =>
                onUpdate({
                  averageWorkoutDurationMinutes: event.target.value
                    ? Number(event.target.value)
                    : undefined,
                })
              }
              style={fieldStyle}
            />
          </label>
        </>
      )}
    </form>
  )
}

const labelStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 4,
  fontSize: 13,
}

const fieldStyle: CSSProperties = {
  padding: '8px 10px',
  borderRadius: 6,
  border: '1px solid var(--border)',
  background: 'var(--surface)',
  fontSize: 14,
}
