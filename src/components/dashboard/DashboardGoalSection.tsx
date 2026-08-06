'use client'

import { DashboardCompactHabitCard } from '@/components/dashboard/DashboardCompactHabitCard'
import { DashboardGoalSummaryHeader } from '@/components/dashboard/DashboardGoalSummaryHeader'
import { DashboardSection } from '@/components/dashboard/DashboardSection'
import type { CapacityContext } from '@/lib/capacity'
import { dashboardHabitGridStyle, dashboardSectionSubtitleStyle } from '@/lib/presentation/dashboard-ui'
import type { DashboardGoalSectionModel } from '@/lib/presentation/dashboard-ia'
import type { DashboardRelationshipBadge } from '@/lib/habits/habit-relationship-presentation'

export function DashboardGoalSection({
  section,
  onLogged,
  relationshipBadgesByHabitId,
  referenceDate,
  capacityContext,
}: {
  section: DashboardGoalSectionModel
  onLogged?: () => void
  relationshipBadgesByHabitId?: ReadonlyMap<string, readonly DashboardRelationshipBadge[]>
  referenceDate: string
  capacityContext?: CapacityContext
}) {
  return (
    <DashboardSection variant="default" aria-label={section.portfolio.goal.title}>
      <DashboardGoalSummaryHeader
        summary={section.portfolio}
        expectedTodayCount={section.expectedTodayCount}
        capacityContext={capacityContext}
      />

      {section.habits.length === 0 ? (
        <p style={{ ...dashboardSectionSubtitleStyle, margin: '12px 0 0' }}>
          No habits expected today.
        </p>
      ) : (
        <div style={{ ...dashboardHabitGridStyle, marginTop: 12 }}>
          {section.habits.map(({ summary, href }) => (
            <DashboardCompactHabitCard
              key={summary.habitId}
              summary={summary}
              overviewHref={href}
              onLogged={onLogged}
              referenceDate={referenceDate}
              relationshipBadges={relationshipBadgesByHabitId?.get(summary.habitId) ?? []}
              capacityContext={capacityContext}
            />
          ))}
        </div>
      )}
    </DashboardSection>
  )
}
