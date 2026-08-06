'use client'

import type { EvaluationDashboard } from '@/lib/analytics/evaluation-framework'

type EvaluationDashboardSummaryProps = {
  dashboard: EvaluationDashboard
}

function percent(value: number): string {
  return `${Math.round(value)}%`
}

export function EvaluationDashboardSummary({
  dashboard,
}: EvaluationDashboardSummaryProps) {
  if (dashboard.recommendationsTotal === 0 && dashboard.weaknessesTotal === 0) {
    return (
      <p style={{ fontSize: 14, color: 'var(--muted-foreground)', margin: 0 }}>
        No evaluation data yet. Coaching outcomes appear after recommendations and follow-up sessions.
      </p>
    )
  }

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
        gap: 12,
      }}
    >
      <div style={{ padding: '12px 14px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--surface-muted)' }}>
        <div style={{ fontSize: 12, color: 'var(--muted-foreground)', marginBottom: 4 }}>
          Recommendations Followed
        </div>
        <div style={{ fontSize: 20, fontWeight: 700 }}>
          {dashboard.recommendationsFollowed}/{dashboard.recommendationsTotal}
        </div>
        {dashboard.partialRecommendationsFollowed > 0 && (
          <div style={{ fontSize: 12, color: 'var(--muted-foreground)', marginTop: 2 }}>
            +{dashboard.partialRecommendationsFollowed} partial
          </div>
        )}
      </div>
      <div style={{ padding: '12px 14px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--surface-muted)' }}>
        <div style={{ fontSize: 12, color: 'var(--muted-foreground)', marginBottom: 4 }}>
          Weaknesses Resolved
        </div>
        <div style={{ fontSize: 20, fontWeight: 700 }}>
          {dashboard.weaknessesResolved}/{dashboard.weaknessesTotal}
        </div>
      </div>
      <div style={{ padding: '12px 14px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--surface-muted)' }}>
        <div style={{ fontSize: 12, color: 'var(--muted-foreground)', marginBottom: 4 }}>
          Average Improvement
        </div>
        <div style={{ fontSize: 20, fontWeight: 700 }}>
          {dashboard.averageImprovementPercent.toFixed(1)}%
        </div>
      </div>
      <div style={{ padding: '12px 14px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--surface-muted)' }}>
        <div style={{ fontSize: 12, color: 'var(--muted-foreground)', marginBottom: 4 }}>
          Coaching Effectiveness
        </div>
        <div style={{ fontSize: 20, fontWeight: 700 }}>
          {dashboard.coachingEffectiveness.score}/100
        </div>
        <div style={{ fontSize: 12, color: 'var(--muted-foreground)', marginTop: 2 }}>
          Follow-through {percent(dashboard.coachingEffectiveness.followThroughRate)}
        </div>
      </div>
    </div>
  )
}
