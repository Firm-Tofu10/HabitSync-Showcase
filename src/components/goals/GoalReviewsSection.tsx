'use client'

import type { GoalReviewArtifact } from '@/lib/product-memory'
import { presentReviewHorizonLabel, REVIEW_HORIZONS, type ReviewHorizon } from '@/lib/time/review-period'
import { presentGoalHealthStatusLabel } from '@/lib/goals/goal-health'

const btn = {
  padding: '8px 12px',
  borderRadius: 8,
  border: '1px solid var(--border)',
  background: 'var(--surface)',
  color: 'var(--foreground)',
  cursor: 'pointer',
  fontWeight: 600,
  fontSize: 13,
}

type GoalReviewsSectionProps = {
  latestReview: GoalReviewArtifact | null
  previousReviews: GoalReviewArtifact[]
  loading?: boolean
  busy?: boolean
  error?: string | null
  onGenerate: (horizon: ReviewHorizon) => Promise<void>
}

export function GoalReviewsSection({
  latestReview,
  previousReviews,
  loading = false,
  busy = false,
  error = null,
  onGenerate,
}: GoalReviewsSectionProps) {
  return (
    <div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        {REVIEW_HORIZONS.map((horizon) => (
          <button
            key={horizon}
            type="button"
            disabled={busy}
            onClick={() => void onGenerate(horizon)}
            style={{
              ...btn,
              cursor: busy ? 'not-allowed' : 'pointer',
              opacity: busy ? 0.7 : 1,
            }}
          >
            Generate {presentReviewHorizonLabel(horizon)} review
          </button>
        ))}
      </div>

      {error ? (
        <p style={{ margin: '0 0 12px', color: 'var(--error-foreground)', fontSize: 14 }}>{error}</p>
      ) : null}

      {loading ? (
        <p style={{ margin: 0, color: 'var(--muted-foreground)', fontSize: 14 }}>Loading reviews…</p>
      ) : latestReview ? (
        <ReviewCard review={latestReview} title="Latest review" />
      ) : (
        <p style={{ margin: 0, color: 'var(--muted-foreground)', fontSize: 14 }}>
          No reviews yet. Generate a review to capture this period.
        </p>
      )}

      {previousReviews.length > 0 ? (
        <div style={{ marginTop: 16 }}>
          <h3 style={{ margin: '0 0 10px', fontSize: 15 }}>Previous reviews</h3>
          <div style={{ display: 'grid', gap: 10 }}>
            {previousReviews.map((review) => (
              <ReviewCard
                key={review.id}
                review={review}
                title={`${presentReviewHorizonLabel(review.reviewPeriod.horizon)} · ${review.startDate} to ${review.endDate}`}
                compact
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}

function ReviewCard({
  review,
  title,
  compact = false,
}: {
  review: GoalReviewArtifact
  title: string
  compact?: boolean
}) {
  return (
    <article
      style={{
        padding: compact ? '12px 14px' : '14px 16px',
        border: '1px solid var(--border)',
        borderRadius: 10,
        background: 'var(--surface-muted)',
      }}
    >
      <div style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>{title}</div>
      <div style={{ fontSize: compact ? 14 : 16, fontWeight: 700, marginTop: 4 }}>
        {presentReviewHorizonLabel(review.reviewPeriod.horizon)} ·{' '}
        {presentGoalHealthStatusLabel(review.goalHealth.overallStatus)}
      </div>
      <p style={{ margin: '10px 0 0', fontSize: 14, lineHeight: 1.5 }}>{review.generatedSummary}</p>
      {!compact ? (
        <div style={{ marginTop: 10, fontSize: 13, color: 'var(--muted-foreground)' }}>
          {review.achievements.length > 0 ? (
            <p style={{ margin: '0 0 6px' }}>
              Achievements: {review.achievements.map((item) => item.summary).join(' · ')}
            </p>
          ) : null}
          {review.concerns.length > 0 ? (
            <p style={{ margin: 0 }}>
              Concerns: {review.concerns.map((item) => item.summary).join(' · ')}
            </p>
          ) : null}
        </div>
      ) : null}
    </article>
  )
}
