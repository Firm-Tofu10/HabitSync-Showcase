'use client'

import { EvidenceList } from '@/components/analytics/EvidenceList'
import {
  formatScenarioCategoryLabel,
  getScenarioCategoryColor,
  isDisplayableScenarioCategory,
} from '@/lib/analytics/classification'
import {
  formatFatigueCostLabel,
  formatSuggestedVolume,
  type CoachingPrescriptionPlan,
  type PrescribedRecommendation,
} from '@/lib/analytics/coaching-prescription'
import {
  formatRecommendationType,
} from '@/lib/analytics/practice-recommendations'

type PracticeRecommendationsViewProps = {
  plan: CoachingPrescriptionPlan
}

function PrescriptionRow({
  prescription,
}: {
  prescription: PrescribedRecommendation['prescriptions'][number]
}) {
  return (
    <li style={{ marginBottom: 8 }}>
      <div style={{ fontWeight: 600 }}>{prescription.scenario}</div>
      <div
        style={{
          fontSize: 12,
          color: 'var(--muted-foreground)',
          marginTop: 2,
          lineHeight: 1.5,
        }}
      >
        Suggested: {formatSuggestedVolume(prescription)}
        {' · '}
        Fatigue cost: {formatFatigueCostLabel(prescription.fatigueCost)}
      </div>
    </li>
  )
}

function RecommendationCard({
  entry,
}: {
  entry: PrescribedRecommendation
}) {
  const { recommendation, prescriptions } = entry

  return (
    <article
      style={{
        padding: '14px 16px',
        borderRadius: 8,
        border: '1px solid var(--border)',
        background: 'var(--surface)',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '8px 12px',
          marginBottom: 10,
        }}
      >
        <span
          style={{
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: '0.06em',
            color: 'var(--muted-foreground)',
          }}
        >
          Priority {recommendation.priority}
        </span>
        <span
          style={{
            fontSize: 13,
            fontWeight: 700,
            color: getScenarioCategoryColor(recommendation.category),
          }}
        >
          {formatScenarioCategoryLabel(recommendation.category)}
        </span>
        <span
          style={{
            fontSize: 12,
            fontWeight: 700,
            color: 'var(--accent)',
          }}
        >
          {formatRecommendationType(recommendation.recommendationType)}
        </span>
      </div>

      <div style={{ fontSize: 13, marginBottom: 10 }}>
        <strong>Reason:</strong> {recommendation.reason}
      </div>

      {prescriptions.length > 0 && (
        <div style={{ fontSize: 13, marginBottom: 10 }}>
          <strong>Recommended focus:</strong>
          <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
            {prescriptions.map((prescription) => (
              <PrescriptionRow
                key={prescription.scenario}
                prescription={prescription}
              />
            ))}
          </ul>
        </div>
      )}

      <EvidenceList items={recommendation.supportingEvidence} title="Evidence" />
    </article>
  )
}

function SessionSequenceSummary({
  plan,
}: {
  plan: CoachingPrescriptionPlan
}) {
  if (plan.sessionSequence.length <= 1) {
    return null
  }

  return (
    <div
      style={{
        padding: '12px 14px',
        borderRadius: 8,
        border: '1px dashed var(--border)',
        background: 'var(--background)',
        fontSize: 13,
      }}
    >
      <strong>Suggested session order:</strong>
      <ol style={{ margin: '8px 0 0', paddingLeft: 18, lineHeight: 1.6 }}>
        {plan.sessionSequence.map((step, index) => (
          <li key={`${step.scenario}-${index}`}>
            {formatScenarioCategoryLabel(step.category)} — {step.scenario} (
            {formatSuggestedVolume(step)}, {formatFatigueCostLabel(step.fatigueCost)})
          </li>
        ))}
      </ol>
    </div>
  )
}

export function PracticeRecommendationsView({
  plan,
}: PracticeRecommendationsViewProps) {
  const { prescribedRecommendations } = plan

  const visibleRecommendations = prescribedRecommendations.filter((entry) =>
    isDisplayableScenarioCategory(entry.recommendation.category)
  )

  if (visibleRecommendations.length === 0) {
    return (
      <p style={{ fontSize: 14, color: 'var(--muted-foreground)', margin: 0 }}>
        No practice recommendations right now. Weakness signals look stable across
        your categories.
      </p>
    )
  }

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <SessionSequenceSummary plan={plan} />
      {visibleRecommendations.map((entry) => (
        <RecommendationCard
          key={entry.recommendation.category}
          entry={entry}
        />
      ))}
    </div>
  )
}
