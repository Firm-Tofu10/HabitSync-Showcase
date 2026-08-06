'use client'

import {
  formatSuggestedVolume,
  type CoachingPrescriptionPlan,
} from '@/lib/analytics/coaching-prescription'

type SuggestedSessionOrderViewProps = {
  plan: CoachingPrescriptionPlan | null
}

export function SuggestedSessionOrderView({ plan }: SuggestedSessionOrderViewProps) {
  if (!plan || plan.sessionSequence.length < 2) {
    return null
  }

  return (
    <div
      style={{
        marginTop: 12,
        padding: '12px 14px',
        borderRadius: 8,
        border: '1px dashed var(--border)',
        background: 'var(--background)',
      }}
    >
      <div
        style={{
          fontSize: 12,
          fontWeight: 700,
          marginBottom: 8,
          color: 'var(--muted-foreground)',
        }}
      >
        Suggested session order
      </div>
      <ol
        style={{
          margin: 0,
          paddingLeft: 18,
          fontSize: 13,
          lineHeight: 1.6,
        }}
      >
        {plan.sessionSequence.map((step, index) => (
          <li key={`${step.scenario}-${index}`}>
            {step.scenario} ({formatSuggestedVolume(step)})
          </li>
        ))}
      </ol>
    </div>
  )
}
