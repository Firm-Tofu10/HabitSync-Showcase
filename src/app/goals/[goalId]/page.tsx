'use client'

import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'next/navigation'

import { FormLoadingMessage } from '@/components/feedback/FormFeedback'
import { AppPageShell, BackNavLink } from '@/components/layout/AppNavigation'
import { GoalDetailView } from '@/components/goals/GoalDetailView'
import { useCanonicalTemporalContext } from '@/contexts/CanonicalTemporalContext'
import { useGoalDashboard } from '@/hooks/useGoalDashboard'
import { useGoalReviews } from '@/hooks/useGoalReviews'
import { presentGoalPortfolioForToday } from '@/lib/alpha/portfolio-cadence-presentation'
import { goalsListPath } from '@/lib/navigation/goal-routes'
import { supabase } from '@/lib/supabase'
import { useCapacityEvents } from '@/hooks/useCapacityEvents'
import { PresentationErrorState, PresentationGuidedEmptyState } from '@/lib/presentation/presentation-states'

/**
 * Authenticated Goal Detail — mounts only under Personalization → CTRB.
 */
function GoalDetailAuthenticated({
  goalId,
  userId,
}: {
  goalId: string
  userId: string
}) {
  const temporal = useCanonicalTemporalContext()
  const { state, loading, error, getGoalPortfolio } = useGoalDashboard(userId)
  const { buildContext: buildCapacityContext } = useCapacityEvents(
    userId,
    temporal.capacityReferenceDate
  )
  const portfolio = state ? getGoalPortfolio(goalId) : null
  const capacityContext = buildCapacityContext(
    portfolio
      ? Object.fromEntries(portfolio.members.map((member) => [member.habitId, goalId]))
      : {}
  )
  const presentedPortfolio = useMemo(() => {
    if (!portfolio || !state) {
      return null
    }

    return presentGoalPortfolioForToday(
      portfolio,
      state.habitRows,
      temporal.presentationReferenceDate,
      temporal.timeSettings.timezone,
      capacityContext
    )
  }, [
    portfolio,
    state,
    temporal.presentationReferenceDate,
    temporal.timeSettings.timezone,
    goalId,
    capacityContext,
  ])

  const {
    latestReview,
    previousReviews,
    loading: reviewsLoading,
    busy: reviewsBusy,
    error: reviewsError,
    generateReview,
  } = useGoalReviews(
    userId,
    goalId,
    portfolio,
    temporal.evaluationReferenceDate,
    temporal.timeSettings.timezone
  )

  if (loading) {
    return (
      <AppPageShell variant="goals" backLink={{ href: goalsListPath(), label: 'Goals' }}>
        <FormLoadingMessage message="Loading goal…" />
      </AppPageShell>
    )
  }

  if (error) {
    return (
      <AppPageShell variant="goals" backLink={{ href: goalsListPath(), label: 'Goals' }}>
        <PresentationErrorState message={error} />
        <div style={{ marginTop: 12 }}>
          <BackNavLink href={goalsListPath()} label="Goals" />
        </div>
      </AppPageShell>
    )
  }

  if (!presentedPortfolio || presentedPortfolio.goal.status === 'archived') {
    return (
      <AppPageShell variant="goals" backLink={{ href: goalsListPath(), label: 'Goals' }}>
        <PresentationGuidedEmptyState
          title="Goal unavailable"
          message="This goal was not found or has been archived."
          actionLabel="Back to Goals"
          actionHref={goalsListPath()}
        />
      </AppPageShell>
    )
  }

  return (
    <GoalDetailView
      portfolio={presentedPortfolio}
      referenceDate={temporal.evaluationReferenceDate}
      capacityContext={capacityContext}
      latestReview={latestReview}
      previousReviews={previousReviews}
      reviewsLoading={reviewsLoading}
      reviewsBusy={reviewsBusy}
      reviewsError={reviewsError}
      onGenerateReview={async (horizon) => {
        await generateReview(horizon)
      }}
    />
  )
}

export default function GoalDetailPage() {
  const params = useParams<{ goalId: string }>()
  const goalId = params.goalId
  const [userId, setUserId] = useState<string | null>(null)
  const [authLoading, setAuthLoading] = useState(true)

  useEffect(() => {
    const init = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      setUserId(user?.id ?? null)
      setAuthLoading(false)
    }
    void init()
  }, [])

  if (authLoading) {
    return (
      <AppPageShell variant="goals" backLink={{ href: goalsListPath(), label: 'Goals' }}>
        <FormLoadingMessage message="Loading goal…" />
      </AppPageShell>
    )
  }

  if (!userId) {
    return (
      <AppPageShell variant="goals" backLink={{ href: '/', label: 'Dashboard' }}>
        <PresentationGuidedEmptyState
          title="Sign in required"
          message="Open the dashboard and sign in to view goal details."
          actionLabel="Go to Dashboard"
          actionHref="/"
        />
      </AppPageShell>
    )
  }

  if (!goalId) {
    return (
      <AppPageShell variant="goals" backLink={{ href: goalsListPath(), label: 'Goals' }}>
        <PresentationGuidedEmptyState
          title="Goal unavailable"
          message="This goal was not found or has been archived."
          actionLabel="Back to Goals"
          actionHref={goalsListPath()}
        />
      </AppPageShell>
    )
  }

  return <GoalDetailAuthenticated goalId={goalId} userId={userId} />
}
