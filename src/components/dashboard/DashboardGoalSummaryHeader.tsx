'use client'

import Link from 'next/link'

import { GoalHealthStoryList } from '@/components/goals/GoalHealthStoryList'
import { DashboardGoalCompletionGroupsSummary } from '@/components/dashboard/DashboardGoalCompletionGroupsSummary'
import { goalDetailPath } from '@/lib/navigation/goal-routes'
import type { CapacityContext } from '@/lib/capacity'
import { countPausedHabitsInContext, presentGoalHealthCapacitySummary } from '@/lib/capacity'
import type { GoalPortfolioSummary } from '@/lib/goals/goal-dashboard'
import { composeGoalHealthStoryLines } from '@/lib/goals/goal-health-evidence-presentation'
import { presentGoalHealthStatusLabel } from '@/lib/goals/goal-health'
import {
  dashboardLinkStyle,
  dashboardMetaLineStyle,
  dashboardSectionTitleStyle,
} from '@/lib/presentation/dashboard-ui'

export function DashboardGoalSummaryHeader({
  summary,
  expectedTodayCount,
  capacityContext,
}: {
  summary: GoalPortfolioSummary
  expectedTodayCount: number
  capacityContext?: CapacityContext
}) {
  const { goal, counts, goalHealth, members, completionGroups } = summary
  const evidenceContext = {
    referenceDate: goalHealth.referenceDate,
    completionGroups,
    capacity: capacityContext,
  }
  const storyLines = composeGoalHealthStoryLines(members, evidenceContext)
  const capacitySummary =
    capacityContext &&
    presentGoalHealthCapacitySummary(
      capacityContext,
      countPausedHabitsInContext(
        members.map((member) => member.habitId),
        capacityContext
      )
    )

  const metaParts = [
    `${counts.activeHabits} active`,
    presentGoalHealthStatusLabel(goalHealth.overallStatus),
    expectedTodayCount > 0 ? `${expectedTodayCount} expected today` : null,
    capacitySummary,
  ].filter(Boolean)

  return (
    <header
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        gap: 12,
        flexWrap: 'wrap',
        paddingBottom: 12,
        borderBottom: '1px solid var(--border)',
      }}
    >
      <div style={{ minWidth: 0 }}>
        <h2 style={dashboardSectionTitleStyle}>{goal.title}</h2>
        <p style={dashboardMetaLineStyle}>{metaParts.join(' · ')}</p>
        <GoalHealthStoryList lines={storyLines} compact maxLines={2} />
        <DashboardGoalCompletionGroupsSummary groups={completionGroups} />
      </div>
      <Link href={goalDetailPath(goal.id)} style={dashboardLinkStyle}>
        Open goal →
      </Link>
    </header>
  )
}
