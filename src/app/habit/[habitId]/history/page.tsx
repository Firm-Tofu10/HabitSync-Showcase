'use client'

import { useState } from 'react'

import { LearningStudyHistoryView } from '@/components/learning/LearningStudyHistoryView'
import {
  SessionHistoryView,
  type SessionHistoryViewMode,
} from '@/components/logs/SessionHistoryView'
import { ContentPanel } from '@/components/layout/ContentPanel'
import { PageHeader } from '@/components/layout/HabitShell'
import { WaterIntakeHistoryView } from '@/components/water-intake/WaterIntakeHistoryView'
import { SleepHistoryView } from '@/components/sleep/SleepHistoryView'
import { useHabitContext } from '@/contexts/HabitContext'
import { useHabitSectionRedirect } from '@/hooks/useHabitSectionRedirect'
import { resolveHabitArchetypeId } from '@/lib/navigation/archetype-route-policy'
import { habitSectionPath } from '@/lib/navigation/habit-routes'
import { getHistoryEmptyHint } from '@/lib/presentation/archetype-presentation'
import { PresentationGuidedEmptyState } from '@/lib/presentation/presentation-states'

export default function HabitHistoryPage() {
  const { habit } = useHabitContext()
  const redirecting = useHabitSectionRedirect('history')
  const archetypeId = resolveHabitArchetypeId(habit?.activity_archetype_id)

  if (redirecting) {
    return null
  }

  if (archetypeId === 'water_intake') {
    return <WaterIntakeHistoryView />
  }

  if (archetypeId === 'sleep') {
    return <SleepHistoryView />
  }

  if (archetypeId === 'learning') {
    return <LearningStudyHistoryView />
  }

  return <AimTrainingHistoryView />
}

function AimTrainingHistoryView() {
  const { logs, habitId } = useHabitContext()
  const historyHint =
    getHistoryEmptyHint('aim_training') ??
    'Import a CSV or log manually from Overview to start your history.'
  const [sessionHistoryViewMode, setSessionHistoryViewMode] =
    useState<SessionHistoryViewMode>('by-scenario')

  return (
    <>
      <PageHeader
        title="Session History"
        description="Imported Kovaaks sessions and manual logs for this habit."
      />

      <ContentPanel
        title="Sessions"
        description={
          logs.length > 0
            ? `${logs.length} ${logs.length === 1 ? 'session' : 'sessions'} recorded.`
            : 'Import or log a session to build your training history.'
        }
      >
        {logs.length === 0 ? (
          <PresentationGuidedEmptyState
            title="No sessions yet"
            message={historyHint}
            actionLabel="Go to Overview"
            actionHref={habitSectionPath(habitId, 'overview')}
          />
        ) : (
          <SessionHistoryView
            logs={logs}
            viewMode={sessionHistoryViewMode}
            onViewModeChange={setSessionHistoryViewMode}
          />
        )}
      </ContentPanel>
    </>
  )
}
