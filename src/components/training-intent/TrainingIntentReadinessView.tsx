'use client'

import {
  TRAINING_INTENT_DEFINITIONS,
  formatReadinessState,
  type AdaptiveWarmupPlan,
  type CalibratedReadinessProfile,
  type IntentPlan,
  type ReadinessProfile,
  type TrainingIntent,
} from '@/lib/training-intent'

type TrainingIntentReadinessViewProps = {
  intent: TrainingIntent
  onIntentChange: (intent: TrainingIntent) => void
  supportedIntents: TrainingIntent[]
  readiness: ReadinessProfile
  calibratedReadiness?: CalibratedReadinessProfile
  plan: IntentPlan
  adaptiveWarmup?: AdaptiveWarmupPlan
  showDetails?: boolean
}

export function TrainingIntentReadinessView({
  intent,
  onIntentChange,
  supportedIntents,
  readiness,
  calibratedReadiness,
  plan,
  adaptiveWarmup,
  showDetails = false,
}: TrainingIntentReadinessViewProps) {
  const definitions = TRAINING_INTENT_DEFINITIONS.filter((item) =>
    supportedIntents.includes(item.id)
  )

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))',
          gap: 8,
        }}
      >
        {definitions.map((definition) => {
          const selected = definition.id === intent
          return (
            <button
              key={definition.id}
              type="button"
              onClick={() => onIntentChange(definition.id)}
              style={{
                padding: '8px 10px',
                borderRadius: 8,
                border: selected
                  ? '2px solid var(--accent)'
                  : '1px solid var(--border)',
                background: selected ? 'var(--surface-muted)' : 'var(--surface)',
                cursor: 'pointer',
                textAlign: 'left',
                fontSize: 13,
              }}
            >
              <div style={{ fontWeight: 700 }}>{definition.label}</div>
            </button>
          )
        })}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
          gap: 10,
        }}
      >
        <Metric label="Readiness score" value={`${readiness.score}/100`} />
        <Metric label="Readiness state" value={formatReadinessState(readiness.state)} />
        <Metric
          label="Confidence"
          value={
            calibratedReadiness?.calibratedConfidence ?? readiness.confidence
          }
        />
        {calibratedReadiness && (
          <Metric
            label="Prediction accuracy"
            value={`${calibratedReadiness.recentAccuracyPercent}%`}
          />
        )}
        <Metric label="Volume" value={plan.estimatedVolume} />
      </div>

      <div
        style={{
          padding: '12px 14px',
          borderRadius: 8,
          border: '1px solid var(--border)',
          background: 'var(--surface-muted)',
          fontSize: 14,
        }}
      >
        <div style={{ fontWeight: 700, marginBottom: 6 }}>Recommended action</div>
        <p style={{ margin: 0, lineHeight: 1.5 }}>{plan.recommendedAction}</p>
      </div>

      {showDetails && (
        <div style={{ fontSize: 13 }}>
          <div style={{ fontWeight: 700, marginBottom: 8 }}>Plan actions</div>
          <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
            {plan.actions.map((action) => (
              <li key={action.actionId}>
                <strong>{action.label}</strong> — {action.description}
              </li>
            ))}
          </ul>

          {adaptiveWarmup && intent === 'WARMUP' && (
            <>
              <div style={{ fontWeight: 700, margin: '12px 0 8px' }}>
                Warm-up by category
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
                {adaptiveWarmup.recommendations.map((rec) => (
                  <li key={rec.category}>{rec.message}</li>
                ))}
              </ul>
            </>
          )}

          {plan.warnings.length > 0 && (
            <div style={{ marginTop: 12, color: 'var(--muted-foreground)' }}>
              <strong>Warnings:</strong> {plan.warnings.join(' ')}
            </div>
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
        background: 'var(--surface)',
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
