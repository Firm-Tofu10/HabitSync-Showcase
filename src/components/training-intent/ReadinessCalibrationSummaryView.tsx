'use client'

import type { ReadinessCalibrationSummary } from '@/lib/training-intent/calibration'
import type { CalibratedReadinessProfile } from '@/lib/training-intent/calibration'

type ReadinessCalibrationSummaryViewProps = {
  summary: ReadinessCalibrationSummary
  calibrated: CalibratedReadinessProfile
  showDetails?: boolean
}

export function ReadinessCalibrationSummaryView({
  summary,
  calibrated,
  showDetails = false,
}: ReadinessCalibrationSummaryViewProps) {
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>{summary.headline}</p>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
          gap: 10,
        }}
      >
        <Metric label="Readiness accuracy" value={`${summary.readinessAccuracyPercent}%`} />
        <Metric
          label="Warm-up effectiveness"
          value={`${summary.warmupEffectivenessScore}/100`}
        />
        <Metric
          label="Calibrated confidence"
          value={summary.calibratedConfidence}
        />
        <Metric
          label="Validated blocks"
          value={String(summary.validatedSessions)}
        />
      </div>

      {summary.typicalWarmupSessions !== null && (
        <div style={{ fontSize: 13, color: 'var(--muted-foreground)' }}>
          Typical warm-up before peak: ~{summary.typicalWarmupSessions.toFixed(1)} session(s)
        </div>
      )}

      {showDetails && (
        <div style={{ fontSize: 13 }}>
          <div style={{ fontWeight: 700, marginBottom: 8 }}>Confidence explanations</div>
          <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
            {summary.confidenceExplanations.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>

          {calibrated.warmupEffectiveness.categories.length > 0 && (
            <>
              <div style={{ fontWeight: 700, margin: '12px 0 8px' }}>
                Category warm-up effectiveness
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
                {calibrated.warmupEffectiveness.categories.map((item) => (
                  <li key={item.category}>
                    {item.category}: {item.effectiveWarmupRate}% effective (
                    {item.sampleBlockCount} blocks)
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        border: '1px solid var(--border)',
        borderRadius: 8,
        padding: '10px 12px',
        background: 'var(--surface-muted)',
      }}
    >
      <div style={{ fontSize: 11, color: 'var(--muted-foreground)', fontWeight: 600 }}>
        {label}
      </div>
      <div style={{ fontSize: 16, fontWeight: 700, marginTop: 4, textTransform: 'capitalize' }}>
        {value}
      </div>
    </div>
  )
}
