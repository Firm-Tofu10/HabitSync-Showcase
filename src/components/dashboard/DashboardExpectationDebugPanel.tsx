'use client'

import { useMemo, useState } from 'react'

import type { CapacityContext } from '@/lib/capacity'
import type { TodaysFocusPresentation } from '@/lib/focus'
import { traceFocusInclusionForHabit } from '@/lib/focus/focus-engine'
import { isHabitExpectationImpossible } from '@/lib/focus/focus-planning-presentation'
import type { GoalDashboardIndex } from '@/lib/goals/goal-dashboard'
import { resolveHabitExpectation } from '@/lib/habits/habit-expectation-defaults'
import type { HabitRelationship } from '@/lib/habits/habit-relationship-types'
import type { DashboardNavigableSummary } from '@/lib/presentation/dashboard-portfolio-groups'
import {
  buildDashboardTodaysFocusRenderModel,
  hashDashboardSummaryIdentity,
} from '@/lib/presentation/dashboard-todays-focus-render'
import { presentExpectationHealthStateLabel } from '@/lib/presentation/expectation-health-state-presentation'
import { isHabitExpectationSatisfied } from '@/lib/presentation/expectation-satisfaction'
import { presentHabitHealthStateLabel } from '@/lib/presentation/habit-health-state-presentation'
import type { Database } from '@/lib/database.types'

type HabitRow = Database['public']['Tables']['habits']['Row']

type DashboardExpectationDebugPanelProps = {
  navigableSummaries: readonly DashboardNavigableSummary[]
  habits: readonly HabitRow[]
  relationships: readonly HabitRelationship[]
  goalIndex: GoalDashboardIndex | null
  referenceDate: string
  timezone: string
  capacity?: CapacityContext
  focusPresentation: TodaysFocusPresentation
}

function DebugRow({ label, value }: { label: string; value: string | number | boolean | null }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '140px 1fr', gap: 8, fontSize: 12 }}>
      <span style={{ color: 'var(--muted-foreground)' }}>{label}</span>
      <span style={{ fontFamily: 'var(--font-mono, monospace)', wordBreak: 'break-word' }}>
        {value == null ? '—' : String(value)}
      </span>
    </div>
  )
}

function HabitDebugCard({
  navigable,
  habit,
  focusInput,
  relationships,
  goalIndex,
  referenceDate,
  objectIdentityHash,
  renderedSection,
}: {
  navigable: DashboardNavigableSummary
  habit: HabitRow
  focusInput: {
    navigableSummaries: readonly DashboardNavigableSummary[]
    goalIndex: GoalDashboardIndex | null
    habits: readonly HabitRow[]
    relationships: readonly HabitRelationship[]
    referenceDate: string
    timezone: string
    capacity?: CapacityContext
  }
  relationships: readonly HabitRelationship[]
  goalIndex: GoalDashboardIndex | null
  referenceDate: string
  objectIdentityHash: string
  renderedSection: string | null
}) {
  const summary = navigable.summary
  const expectation = resolveHabitExpectation(habit.archetype_config, habit.name)
  const evaluation = summary.habitHealth?.expectationEvaluation
  const focusTrace = traceFocusInclusionForHabit(focusInput, habit.id)
  const satisfied = isHabitExpectationSatisfied(summary, referenceDate, { expectation })

  const equivalentGroup = relationships.find(
    (relationship) =>
      relationship.relationshipType === 'equivalent' &&
      (relationship.sourceHabitId === habit.id || relationship.targetHabitId === habit.id)
  )

  const completionGroup = goalIndex?.summaries
    .flatMap((portfolio) => portfolio.completionGroups)
    .find((group) => group.members.some((member) => member.habitId === habit.id))

  return (
    <article
      style={{
        border: '1px solid var(--border)',
        borderRadius: 8,
        padding: 12,
        display: 'grid',
        gap: 8,
        background: 'var(--card)',
      }}
    >
      <h4 style={{ margin: 0, fontSize: 13, fontWeight: 600 }}>{summary.habitName}</h4>
      <DebugRow
        label="Expectation"
        value={`${expectation.frequency} · target ${expectation.targetCount}`}
      />
      <DebugRow
        label="Progress"
        value={
          evaluation
            ? `${evaluation.progressCount}/${evaluation.targetCount} (${presentExpectationHealthStateLabel(evaluation.state)})`
            : `${summary.habitConsistency?.activeDaysThisWeek ?? 0} active days`
        }
      />
      <DebugRow label="Week sessions" value={summary.activitySummary?.weekSessionCount ?? null} />
      <DebugRow
        label="Week/progress match"
        value={
          summary.activitySummary?.weekSessionCount == null ||
          evaluation?.progressCount == null
            ? null
            : summary.activitySummary.weekSessionCount === evaluation.progressCount
        }
      />
      <DebugRow
        label="Health"
        value={
          summary.habitHealth?.healthState
            ? presentHabitHealthStateLabel(summary.habitHealth.healthState)
            : summary.health.overallScore
        }
      />
      <DebugRow label="Satisfied" value={satisfied} />
      <DebugRow label="Focus score" value={focusTrace.focusScore} />
      <DebugRow
        label="Equivalent"
        value={
          equivalentGroup
            ? `${equivalentGroup.sourceHabitId} ↔ ${equivalentGroup.targetHabitId}`
            : null
        }
      />
      <DebugRow
        label="Completion group"
        value={
          completionGroup
            ? `${completionGroup.name} (satisfied: ${completionGroup.satisfiedToday})`
            : null
        }
      />
      <DebugRow label="Reason included" value={focusTrace.reasonIncluded} />
      <DebugRow label="Reason excluded" value={focusTrace.reasonExcluded} />
      <DebugRow label="Rendered section" value={renderedSection} />
      <DebugRow label="Object identity hash" value={objectIdentityHash} />
      <DebugRow label="Remaining focus" value={focusTrace.inRemainingFocus} />
      <DebugRow label="Impossible" value={isHabitExpectationImpossible(summary)} />
    </article>
  )
}

/** Development-only dashboard diagnostics — never rendered in production. */
export function DashboardExpectationDebugPanel(props: DashboardExpectationDebugPanelProps) {
  const [expanded, setExpanded] = useState(false)

  const focusInput = useMemo(
    () => ({
      navigableSummaries: props.navigableSummaries,
      goalIndex: props.goalIndex,
      habits: props.habits,
      relationships: props.relationships,
      referenceDate: props.referenceDate,
      timezone: props.timezone,
      capacity: props.capacity,
    }),
    [
      props.navigableSummaries,
      props.goalIndex,
      props.habits,
      props.relationships,
      props.referenceDate,
      props.timezone,
      props.capacity,
    ]
  )

  const habitById = useMemo(
    () => new Map(props.habits.map((habit) => [habit.id, habit])),
    [props.habits]
  )

  const habitConfigById = useMemo(
    () => new Map(props.habits.map((habit) => [habit.id, habit.archetype_config])),
    [props.habits]
  )

  const renderModel = useMemo(
    () =>
      buildDashboardTodaysFocusRenderModel(
        props.focusPresentation,
        props.referenceDate,
        habitConfigById
      ),
    [props.focusPresentation, props.referenceDate, habitConfigById]
  )

  if (process.env.NODE_ENV !== 'development') {
    return null
  }

  return (
    <details
      style={{
        marginTop: 16,
        border: '1px dashed var(--border)',
        borderRadius: 8,
        padding: '8px 12px',
        background: 'color-mix(in srgb, var(--muted) 30%, transparent)',
      }}
      open={expanded}
      onToggle={(event) => setExpanded((event.currentTarget as HTMLDetailsElement).open)}
    >
      <summary style={{ cursor: 'pointer', fontSize: 12, fontWeight: 600, userSelect: 'none' }}>
        Dashboard debug (development only)
      </summary>
      <div style={{ marginTop: 12, display: 'grid', gap: 12 }}>
        <p style={{ margin: 0, fontSize: 11, color: 'var(--muted-foreground)' }}>
          Reference date: {props.referenceDate}
        </p>

        {renderModel.remaining.length > 0 ? (
          <section style={{ display: 'grid', gap: 10 }}>
            <h3 style={{ margin: 0, fontSize: 12, fontWeight: 700 }}>
              Rendered Remaining Focus cards ({renderModel.remaining.length})
            </h3>
            {renderModel.remaining.map((item) => {
              const focusTrace = traceFocusInclusionForHabit(focusInput, item.habitId)
              return (
                <article
                  key={item.habitId}
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                    padding: 12,
                    display: 'grid',
                    gap: 6,
                    background: 'var(--card)',
                  }}
                >
                  <h4 style={{ margin: 0, fontSize: 13, fontWeight: 600 }}>{item.habitName}</h4>
                  <DebugRow label="Pipeline stage" value="remaining_focus_cards → react_render" />
                  <DebugRow label="Reason included" value={item.includedReason ?? focusTrace.reasonIncluded} />
                  <DebugRow label="Reason excluded" value={focusTrace.reasonExcluded} />
                  <DebugRow label="Expectation satisfied" value={item.expectationSatisfied} />
                  <DebugRow label="Evaluation state" value={item.evaluationState} />
                  <DebugRow label="Progress" value={item.progressCount} />
                  <DebugRow label="Target" value={item.targetCount} />
                  <DebugRow label="Focus score" value={item.focusScore} />
                  <DebugRow label="Source module" value={item.sourceModule} />
                  <DebugRow label="Object identity hash" value={item.objectIdentityHash} />
                  <DebugRow
                    label="Summary ref === navigable"
                    value={item.summaryObjectRef === props.navigableSummaries.find((nav) => nav.summary.habitId === item.habitId)?.summary}
                  />
                </article>
              )
            })}
          </section>
        ) : (
          <p style={{ margin: 0, fontSize: 11, color: 'var(--muted-foreground)' }}>
            No Remaining Focus cards in Focus Engine output.
          </p>
        )}

        <section style={{ display: 'grid', gap: 10 }}>
          <h3 style={{ margin: 0, fontSize: 12, fontWeight: 700 }}>All navigable habits</h3>
          <div style={{ display: 'grid', gap: 12 }}>
            {props.navigableSummaries.map((navigable) => {
              const habit = habitById.get(navigable.summary.habitId)
              if (!habit) {
                return null
              }

              return (
                <HabitDebugCard
                  key={navigable.summary.habitId}
                  navigable={navigable}
                  habit={habit}
                  focusInput={focusInput}
                  relationships={props.relationships}
                  goalIndex={props.goalIndex}
                  referenceDate={props.referenceDate}
                  objectIdentityHash={hashDashboardSummaryIdentity(navigable.summary)}
                  renderedSection={
                    renderModel.remaining.some((item) => item.habitId === navigable.summary.habitId)
                      ? 'remaining'
                      : renderModel.completedToday.some((item) => item.habitId === navigable.summary.habitId)
                        ? 'completed_today'
                        : renderModel.needsPlanning.some((item) => item.habitId === navigable.summary.habitId)
                          ? 'needs_planning'
                          : null
                  }
                />
              )
            })}
          </div>
        </section>
      </div>
    </details>
  )
}
