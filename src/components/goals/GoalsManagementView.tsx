'use client'

import { useEffect, useMemo, useState } from 'react'

import {
  FormErrorMessage,
  FormLoadingMessage,
} from '@/components/feedback/FormFeedback'
import { AppTopNav } from '@/components/layout/AppTopNav'
import { AppPageShell } from '@/components/layout/AppNavigation'
import { PageHeader } from '@/components/layout/PageHeader'
import { ContentPanel } from '@/components/layout/ContentPanel'
import { useCanonicalTemporalContext } from '@/contexts/CanonicalTemporalContext'
import { useCapacityEvents } from '@/hooks/useCapacityEvents'
import { useGoalDashboard } from '@/hooks/useGoalDashboard'
import { useGoalsOrganization } from '@/hooks/useGoalsOrganization'
import { presentGoalDashboardIndexForToday } from '@/lib/alpha/portfolio-cadence-presentation'
import type { Goal } from '@/lib/goals'
import { supabase } from '@/lib/supabase'

import { GoalCreateForm } from './GoalCreateForm'
import { GoalDashboardCard } from './GoalDashboardCard'
import { GoalEditorPanel } from './GoalEditorPanel'
import { GoalList } from './GoalList'
import { PresentationGuidedEmptyState } from '@/lib/presentation/presentation-states'

/**
 * Authenticated Goals list — mounts only under Personalization → CTRB.
 */
function GoalsAuthenticatedManagement({ userId }: { userId: string }) {
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null)
  const temporal = useCanonicalTemporalContext()

  const {
    state: organizationState,
    loading: organizationLoading,
    error: organizationError,
    busy,
    createGoal,
    updateGoal,
    archiveGoal,
    restoreGoal,
    moveGoal,
    assignHabit,
    reload: reloadOrganization,
  } = useGoalsOrganization(userId)

  const {
    state: dashboardState,
    loading: dashboardLoading,
    error: dashboardError,
    reload: reloadDashboard,
  } = useGoalDashboard(userId)

  const { buildContext: buildCapacityContext } = useCapacityEvents(
    userId,
    temporal.capacityReferenceDate
  )

  const capacityContext = useMemo(() => {
    if (!dashboardState) {
      return buildCapacityContext()
    }

    return buildCapacityContext(
      Object.fromEntries(
        dashboardState.index.summaries.flatMap((portfolio) =>
          portfolio.members.map((member) => [member.habitId, portfolio.goal.id] as const)
        )
      )
    )
  }, [buildCapacityContext, dashboardState])

  const presentedDashboardIndex = useMemo(() => {
    if (!dashboardState) {
      return null
    }

    return presentGoalDashboardIndexForToday(
      dashboardState.index,
      dashboardState.habitRows,
      temporal.presentationReferenceDate,
      temporal.timeSettings.timezone,
      capacityContext
    )
  }, [
    dashboardState,
    temporal.presentationReferenceDate,
    temporal.timeSettings.timezone,
    capacityContext,
  ])

  const reloadAll = async () => {
    await Promise.all([reloadOrganization(), reloadDashboard()])
  }

  const editingGoal: Goal | null =
    organizationState?.goals.find((goal) => goal.id === editingGoalId) ??
    organizationState?.archivedGoals.find((goal) => goal.id === editingGoalId) ??
    null

  const editingIndex =
    editingGoal && organizationState
      ? organizationState.goals.findIndex((goal) => goal.id === editingGoal.id)
      : -1

  const loading = organizationLoading || dashboardLoading
  const error = organizationError ?? dashboardError

  return (
    <AppPageShell variant="goals">
      <AppTopNav />

      <PageHeader
        title="Goals"
        description="See how each portfolio is doing and which habits need attention."
      />

      <FormErrorMessage message={error} />

      <ContentPanel
        title="Goal portfolios"
        description="Grouped habits, latest activity, and organizational status."
        style={{ marginTop: 20 }}
      >
        {loading ? (
          <FormLoadingMessage message="Loading goals…" />
        ) : presentedDashboardIndex?.summaries.length ? (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 12 }}>
            {presentedDashboardIndex.summaries.map((summary, index) => (
              <li key={summary.goal.id}>
                <GoalDashboardCard
                  summary={summary}
                  index={index}
                  busy={busy}
                  onEdit={setEditingGoalId}
                />
              </li>
            ))}
          </ul>
        ) : (
          <PresentationGuidedEmptyState
            title="No goals yet"
            message="Create a goal to group related habits and track Goal Health in one place."
            actionLabel="Create a goal below"
            actionHref="#create-goal"
          />
        )}
      </ContentPanel>

      <div id="create-goal">
        <ContentPanel title="Create goal" style={{ marginTop: 20 }}>
          <GoalCreateForm
            disabled={busy}
            onCreate={async (title, description) => {
              await createGoal(title, description)
              await reloadDashboard()
            }}
          />
        </ContentPanel>
      </div>

      <ContentPanel title="Manage goals" style={{ marginTop: 20 }}>
        {loading ? (
          <FormLoadingMessage />
        ) : (
          <>
            {editingGoal && organizationState ? (
              <GoalEditorPanel
                goal={editingGoal}
                habits={organizationState.habits}
                habitGoalMap={organizationState.habitGoalMap}
                canMoveUp={editingIndex > 0}
                canMoveDown={editingIndex >= 0 && editingIndex < organizationState.goals.length - 1}
                busy={busy}
                onSave={async (input) => {
                  await updateGoal(editingGoal.id, input)
                  await reloadAll()
                }}
                onArchive={async () => {
                  await archiveGoal(editingGoal.id)
                  setEditingGoalId(null)
                  await reloadDashboard()
                }}
                onRestore={async () => {
                  await restoreGoal(editingGoal)
                  await reloadDashboard()
                }}
                onMove={async (direction) => {
                  await moveGoal(editingGoal.id, direction)
                  await reloadDashboard()
                }}
                onAssignHabit={async (habitId, assigned) => {
                  await assignHabit(editingGoal.id, habitId, assigned)
                  await reloadDashboard()
                }}
                onClose={() => setEditingGoalId(null)}
              />
            ) : (
              <p style={{ margin: 0, fontSize: 14, color: 'var(--muted-foreground)' }}>
                Select Edit on a goal card to update metadata, ordering, or habit assignment.
              </p>
            )}
          </>
        )}
      </ContentPanel>

      {organizationState && organizationState.archivedGoals.length > 0 ? (
        <ContentPanel title="Archived goals" variant="compact" style={{ marginTop: 20 }}>
          <GoalList
            goals={organizationState.archivedGoals}
            habitCounts={organizationState.habitCounts}
            editingGoalId={editingGoalId}
            busy={busy}
            onEdit={setEditingGoalId}
          />
        </ContentPanel>
      ) : null}
    </AppPageShell>
  )
}

export function GoalsManagementView() {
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
      <AppPageShell variant="goals">
        <FormLoadingMessage message="Loading goals…" />
      </AppPageShell>
    )
  }

  if (!userId) {
    return (
      <AppPageShell variant="goals" backLink={{ href: '/', label: 'Dashboard' }}>
        <PageHeader
          title="Goals"
          description="Sign in from the dashboard to organize habits into goals."
        />
        <PresentationGuidedEmptyState
          title="Sign in required"
          message="Your goals and habit assignments live on the dashboard after you sign in."
          actionLabel="Go to Dashboard"
          actionHref="/"
        />
      </AppPageShell>
    )
  }

  return <GoalsAuthenticatedManagement userId={userId} />
}
