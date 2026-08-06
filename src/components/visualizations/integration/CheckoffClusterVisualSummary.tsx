'use client'

import { useMemo } from 'react'

import type { LogDisplayRecord } from '@/lib/analytics/types'
import {
  buildAlternativeFulfillmentActivityHistory,
  type AlternativeFulfillmentHistoryMember,
} from '@/lib/presentation/alternative-fulfillment-activity-history'

import { VisualizationRenderer } from '../VisualizationRenderer'
import { OverviewNarrativeSection } from './OverviewNarrativeSection'
import { VisualizationGrid } from './VisualizationGrid'
import { withOverviewPresentation } from './model-helpers'

export interface CheckoffClusterVisualSummaryProps {
  loading: boolean
  members: readonly AlternativeFulfillmentHistoryMember[]
  logsByHabitId: ReadonlyMap<string, readonly LogDisplayRecord[]>
  referenceDate: string
  clusterLabel?: string
  /** Trailing weeks for the timeline/calendar window (default 12). */
  weeks?: number
}

/**
 * Overview visual layer for checkoff habits — solo Outcome Logging and
 * Alternative Fulfillment clusters. Uses the shared Overview narrative IA;
 * checkoff widgets are primarily Performance (recent execution).
 *
 * Presentation only — consumes already-loaded logs.
 */
export function CheckoffClusterVisualSummary({
  loading,
  members,
  logsByHabitId,
  referenceDate,
  clusterLabel,
  weeks,
}: CheckoffClusterVisualSummaryProps) {
  const history = useMemo(
    () =>
      buildAlternativeFulfillmentActivityHistory({
        members,
        logsByHabitId,
        referenceDate,
        clusterLabel,
        weeks,
      }),
    [members, logsByHabitId, referenceDate, clusterLabel, weeks]
  )

  const activityTimeline = withOverviewPresentation(history?.activityTimeline, {
    question: 'How have I been executing recently?',
  })
  const weeklyActivity = withOverviewPresentation(history?.weeklyActivity, {
    question: 'How does recent weekly activity compare?',
  })
  const consistencyCalendar = withOverviewPresentation(history?.consistencyCalendar, {
    title: 'Recent Progress',
    question: 'How often have I checked off recently?',
  })

  if (!history || !activityTimeline || !weeklyActivity || !consistencyCalendar) {
    return null
  }

  return (
    <div style={{ display: 'grid', gap: 4 }}>
      <OverviewNarrativeSection id="performance" first dense>
        <div style={{ display: 'grid', gap: 8 }}>
          <VisualizationRenderer
            model={activityTimeline}
            loading={loading}
            compact
            fullWidth
            height={200}
            explain
          />
          <VisualizationGrid minColWidth={260} gap={10}>
            <VisualizationRenderer
              model={weeklyActivity}
              loading={loading}
              compact
              height={180}
              explain
            />
            <VisualizationRenderer
              model={consistencyCalendar}
              loading={loading}
              compact
              height={180}
              explain
            />
          </VisualizationGrid>
        </div>
      </OverviewNarrativeSection>
    </div>
  )
}
