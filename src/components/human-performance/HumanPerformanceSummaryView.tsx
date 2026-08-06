'use client'

import type { AttributionFactor } from '@/lib/human-performance'
import {
  formatRecoveryStatus,
  type HumanPerformanceProfile,
} from '@/lib/human-performance'

type HumanPerformanceSummaryViewProps = {
  profile: HumanPerformanceProfile
  globalInfluences: AttributionFactor[]
}

export function HumanPerformanceSummaryView({
  profile,
  globalInfluences,
}: HumanPerformanceSummaryViewProps) {
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
          gap: 10,
        }}
      >
        <MetricCard
          label="Consistency score"
          value={`${profile.consistency.recentConsistencyScore}/100`}
          detail={`${profile.consistency.trainingDaysThisWeek} day(s) this week · streak ${profile.consistency.currentStreak}`}
        />
        <MetricCard
          label="Recovery status"
          value={formatRecoveryStatus(profile.recovery.status)}
          detail={
            profile.recovery.daysSinceLastTraining !== null
              ? `${profile.recovery.daysSinceLastTraining} day(s) since last session`
              : 'No sessions yet'
          }
        />
        <MetricCard
          label="Performance stability"
          value={profile.performanceVolatility}
          detail={`Stability score ${profile.performanceStabilityScore}/100`}
        />
      </div>

      {globalInfluences.length > 0 && (
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>
            Potential influences
          </div>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.6 }}>
            {globalInfluences.slice(0, 4).map((factor) => (
              <li key={factor.factorId}>
                <strong>{factor.label}</strong> — {factor.description}
              </li>
            ))}
          </ul>
          <p style={{ margin: '8px 0 0', fontSize: 12, color: 'var(--muted-foreground)' }}>
            Probabilistic signals only — not confirmed causes.
          </p>
        </div>
      )}
    </div>
  )
}

function MetricCard({
  label,
  value,
  detail,
}: {
  label: string
  value: string
  detail: string
}) {
  return (
    <div
      style={{
        border: '1px solid var(--border)',
        borderRadius: 8,
        padding: '12px 14px',
        background: 'var(--surface-muted)',
      }}
    >
      <div style={{ fontSize: 11, color: 'var(--muted-foreground)', fontWeight: 600 }}>
        {label}
      </div>
      <div style={{ fontSize: 18, fontWeight: 700, marginTop: 4, textTransform: 'capitalize' }}>
        {value}
      </div>
      <div style={{ fontSize: 12, color: 'var(--muted-foreground)', marginTop: 4 }}>
        {detail}
      </div>
    </div>
  )
}
