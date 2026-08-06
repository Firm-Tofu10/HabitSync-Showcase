'use client'

import { FormErrorMessage } from '@/components/feedback/FormFeedback'
import { AppPageShell, BreadcrumbNav } from '@/components/layout/AppNavigation'
import { AppTopNav } from '@/components/layout/AppTopNav'
import { PageHeader } from '@/components/layout/PageHeader'
import { ContentPanel } from '@/components/layout/ContentPanel'
import { GoalCompletionGroupsPanel } from '@/components/goals/GoalCompletionGroupsPanel'
import { GoalHealthPanel } from '@/components/goals/GoalHealthPanel'
import { GoalReviewsSection } from '@/components/goals/GoalReviewsSection'
import type { GoalPortfolioSummary } from '@/lib/goals/goal-dashboard'
import type { GoalReviewArtifact } from '@/lib/product-memory'
import { goalsListPath } from '@/lib/navigation/goal-routes'
import type { ReviewHorizon } from '@/lib/time/review-period'

import { GoalHabitMemberRow } from './GoalHabitMemberRow'
import { PresentationGuidedEmptyState } from '@/lib/presentation/presentation-states'

import type { CapacityContext } from '@/lib/capacity'

type GoalDetailViewProps = {
  portfolio: GoalPortfolioSummary
  referenceDate: string
  capacityContext?: CapacityContext
  latestReview: GoalReviewArtifact | null
  previousReviews: GoalReviewArtifact[]
  reviewsLoading?: boolean
  reviewsBusy?: boolean
  reviewsError?: string | null
  onGenerateReview: (horizon: ReviewHorizon) => Promise<void>
}

export function GoalDetailView({
  portfolio,
  referenceDate,
  capacityContext,
  latestReview,
  previousReviews,
  reviewsLoading = false,
  reviewsBusy = false,
  reviewsError = null,
  onGenerateReview,
}: GoalDetailViewProps) {
  const { goal, members, counts, latestActivityLabel, goalHealth, completionGroups } = portfolio
  const evidenceContext = {
    referenceDate: goalHealth.referenceDate ?? referenceDate,
    completionGroups,
    capacity: capacityContext,
  }

  return (
    <AppPageShell variant="goals">
      <AppTopNav />

      <BreadcrumbNav
        items={[
          { label: 'Goals', href: goalsListPath() },
          { label: goal.title },
        ]}
      />

      <PageHeader
        title={goal.title}
        description={
          goal.description
            ? `${goal.description} · Status: ${goal.status}`
            : `Status: ${goal.status}`
        }
      />

      <ContentPanel title="Goal Health" style={{ marginTop: 20 }}>
        <GoalHealthPanel
          health={goalHealth}
          members={members}
          evidenceContext={evidenceContext}
        />
      </ContentPanel>

      {completionGroups.length > 0 ? (
        <ContentPanel
          title="Goal Expectations"
          description="Completion groups satisfy shared expectations without fabricating individual habit completion."
          style={{ marginTop: 20 }}
        >
          <GoalCompletionGroupsPanel groups={completionGroups} />
        </ContentPanel>
      ) : null}

      <ContentPanel
        title="Periodic reviews"
        description="Generated summaries only — deterministic composition from Goal Health and habit evidence."
        style={{ marginTop: 20 }}
      >
        <GoalReviewsSection
          latestReview={latestReview}
          previousReviews={previousReviews}
          loading={reviewsLoading}
          busy={reviewsBusy}
          error={reviewsError}
          onGenerate={onGenerateReview}
        />
      </ContentPanel>

      <ContentPanel title="Goal summary" style={{ marginTop: 20 }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
            gap: 12,
          }}
        >
          <Stat label="Habits" value={String(counts.totalHabits)} />
          <Stat label="Active habits" value={String(counts.activeHabits)} />
          <Stat label="Completed habits" value={String(counts.completedHabits)} />
          <Stat label="Retired / dormant" value={String(counts.retiredHabits)} />
        </div>
        <p style={{ margin: '12px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>
          Latest habit activity: {latestActivityLabel ?? 'No recent activity recorded'}
        </p>
        <p style={{ margin: '8px 0 0', fontSize: 12, color: 'var(--muted-foreground)' }}>
          Reference date {referenceDate}. Goal Health reflects how this portfolio’s habits are doing.
        </p>
      </ContentPanel>

      <ContentPanel
        title="Habits in this goal"
        description="Each row reuses the habit's existing health presentation."
        style={{ marginTop: 20 }}
      >
        {members.length === 0 ? (
          <PresentationGuidedEmptyState
            title="No habits in this goal yet"
            message="Assign habits from the Goals page to see health, activity, and completion context here."
            actionLabel="Manage goals"
            actionHref={goalsListPath()}
          />
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {members.map((member) => (
              <GoalHabitMemberRow
                key={member.habitId}
                member={member}
                evidenceContext={evidenceContext}
              />
            ))}
          </div>
        )}
      </ContentPanel>
    </AppPageShell>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        padding: '12px 14px',
        border: '1px solid var(--border)',
        borderRadius: 10,
        background: 'var(--surface-muted)',
      }}
    >
      <div style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{value}</div>
    </div>
  )
}
