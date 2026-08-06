'use client'

import type { CoachingExplainabilityPlan } from '@/lib/analytics/coaching-explainability'
import { formatScenarioCategoryLabel, isDisplayableScenarioCategory } from '@/lib/analytics/classification/format'
import {
  formatFatigueCostLabel,
  formatSuggestedVolume,
  type CoachingPrescription,
  type CoachingPrescriptionPlan,
  type PrescribedRecommendation,
} from '@/lib/analytics/coaching-prescription'
import type { PracticeRecommendation } from '@/lib/analytics/practice-recommendations'
import type { WeaknessFinding } from '@/lib/analytics/weakness-findings'
import type { WeaknessLifecycleRecord } from '@/lib/analytics/weakness-lifecycle'

type ActiveCoachingPrioritiesViewProps = {
  weaknesses: WeaknessFinding[]
  recommendations: PracticeRecommendation[]
  lifecycle: WeaknessLifecycleRecord[]
  prescriptionPlan?: CoachingPrescriptionPlan | null
  explainabilityPlan?: CoachingExplainabilityPlan | null
}

function resolvePrimaryPrescription(
  entry: PrescribedRecommendation | undefined,
  recommendation: PracticeRecommendation
): CoachingPrescription | null {
  if (!entry || entry.prescriptions.length === 0) {
    return null
  }

  const primaryScenario = recommendation.suggestedScenarios[0]
  if (primaryScenario) {
    const match = entry.prescriptions.find(
      (prescription) => prescription.scenario === primaryScenario
    )
    if (match) {
      return match
    }
  }

  return entry.prescriptions[0] ?? null
}

/**
 * @deprecated No production callers as of 2026-07-30. Overview renders coaching
 * priorities from `CoachingResult` via `PracticeRecommendationsView` /
 * `SuggestedSessionOrderView` / `WeaknessDetectionView`. Retained pending the
 * explainability surface decision — see
 * `docs/validation/investigations/coaching-migration-audit-2026-07-30.md`.
 */
export function ActiveCoachingPrioritiesView({
  weaknesses,
  recommendations,
  lifecycle,
  prescriptionPlan,
  explainabilityPlan,
}: ActiveCoachingPrioritiesViewProps) {
  const topWeaknesses = weaknesses
    .filter((weakness) => isDisplayableScenarioCategory(weakness.category))
    .slice(0, 3)
  const topRecommendations = recommendations
    .filter((recommendation) => isDisplayableScenarioCategory(recommendation.category))
    .slice(0, 3)
  const resolved = lifecycle.filter(
    (record) => record.state === 'resolved' && isDisplayableScenarioCategory(record.category)
  )

  const prescriptionByCategory = new Map(
    prescriptionPlan?.prescribedRecommendations.map((entry) => [
      entry.recommendation.category,
      entry,
    ]) ?? []
  )

  if (topWeaknesses.length === 0 && topRecommendations.length === 0) {
    return (
      <p style={{ fontSize: 14, color: 'var(--muted-foreground)', margin: 0 }}>
        No active coaching priorities detected.
      </p>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
          gap: 12,
        }}
      >
      {topWeaknesses.length > 0 && (
        <PriorityCard title="Active weaknesses">
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.6 }}>
            {topWeaknesses.map((weakness) => (
              <li key={weakness.category}>
                <strong>{formatScenarioCategoryLabel(weakness.category)}</strong> —{' '}
                {weakness.reasons[0] ?? 'Multiple signals'}
              </li>
            ))}
          </ul>
        </PriorityCard>
      )}

      {topRecommendations.length > 0 && (
        <PriorityCard title="Practice priorities">
          <ul
            style={{
              margin: 0,
              paddingLeft: 0,
              listStyle: 'none',
              fontSize: 13,
              lineHeight: 1.6,
            }}
          >
            {topRecommendations.map((recommendation, index) => {
              const entry = prescriptionByCategory.get(recommendation.category)
              const prescription = resolvePrimaryPrescription(entry, recommendation)
              const primaryScenario =
                recommendation.suggestedScenarios[0] ??
                prescription?.scenario ??
                recommendation.reason
              const isLast = index === topRecommendations.length - 1

              return (
                <li
                  key={recommendation.category}
                  style={{
                    marginBottom: isLast ? 0 : 12,
                    paddingBottom: isLast ? 0 : 12,
                    borderBottom: isLast ? 'none' : '1px solid var(--border)',
                  }}
                >
                  <div style={{ fontWeight: 700 }}>
                    {formatScenarioCategoryLabel(recommendation.category)}
                  </div>
                  <div style={{ marginTop: 2 }}>{primaryScenario}</div>
                  {prescription && (
                    <div
                      style={{
                        marginTop: 6,
                        fontSize: 12,
                        color: 'var(--muted-foreground)',
                        lineHeight: 1.5,
                      }}
                    >
                      <div>Suggested: {formatSuggestedVolume(prescription)}</div>
                      <div>Fatigue: {formatFatigueCostLabel(prescription.fatigueCost)}</div>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </PriorityCard>
      )}

      {resolved.length > 0 && (
        <PriorityCard title="Recently resolved">
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.6 }}>
            {resolved.map((record) => (
              <li key={record.category}>
                <strong>{formatScenarioCategoryLabel(record.category)}</strong> — weakness
                resolved
              </li>
            ))}
          </ul>
        </PriorityCard>
      )}
      </div>

      {explainabilityPlan && explainabilityPlan.headlineReasons.length > 0 && (
        <div
          style={{
            border: '1px solid var(--border)',
            borderRadius: 8,
            padding: '12px 14px',
            background: 'var(--surface)',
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
            Why this recommendation?
          </div>
          <ul
            style={{
              margin: 0,
              paddingLeft: 18,
              fontSize: 13,
              lineHeight: 1.6,
            }}
          >
            {explainabilityPlan.headlineReasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function PriorityCard({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <div
      style={{
        border: '1px solid var(--border)',
        borderRadius: 8,
        padding: '12px 14px',
        background: 'var(--surface)',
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
        {title}
      </div>
      {children}
    </div>
  )
}
