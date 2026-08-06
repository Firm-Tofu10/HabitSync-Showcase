'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import { ContentPanel } from '@/components/layout/ContentPanel'
import { PageHeader } from '@/components/layout/HabitShell'
import { useHabitContext } from '@/contexts/HabitContext'
import { fetchStudySessions, LEARNING_TOPIC_CATEGORIES, type StudySessionEntry } from '@/lib/learning'
import { formatLearningTopicCategory, getHistoryEmptyHint, getHistoryEmptyMessage } from '@/lib/presentation/archetype-presentation'
import { habitSectionPath } from '@/lib/navigation/habit-routes'
import {
  FormLoadingMessage,
} from '@/components/feedback/FormFeedback'
import { PresentationGuidedEmptyState } from '@/lib/presentation/presentation-states'
import { supabase } from '@/lib/supabase'

function formatCategoryLabel(categoryId: string | undefined): string {
  if (!categoryId) {
    return ''
  }
  const match = LEARNING_TOPIC_CATEGORIES.find((category) => category.id === categoryId)
  return match?.label ?? formatLearningTopicCategory(categoryId)
}

function groupSessionsByDate(sessions: StudySessionEntry[]): Map<string, StudySessionEntry[]> {
  const grouped = new Map<string, StudySessionEntry[]>()
  for (const session of sessions) {
    const existing = grouped.get(session.date) ?? []
    existing.push(session)
    grouped.set(session.date, existing)
  }
  return grouped
}

export function LearningStudyHistoryView() {
  const { habit, habitId } = useHabitContext()
  const historyHint = getHistoryEmptyHint('learning')
  const historyMessage = getHistoryEmptyMessage('learning')
  const [sessions, setSessions] = useState<StudySessionEntry[]>([])
  const [loading, setLoading] = useState(true)

  const reload = useCallback(async () => {
    if (!habit) {
      return
    }

    setLoading(true)
    try {
      setSessions(await fetchStudySessions(supabase, habit.id))
    } catch (error) {
      console.error('fetchStudySessions failed', error)
      setSessions([])
    } finally {
      setLoading(false)
    }
  }, [habit])

  useEffect(() => {
    void reload()
  }, [reload])

  const groupedSessions = useMemo(() => groupSessionsByDate(sessions), [sessions])

  return (
    <>
      <PageHeader
        title="Study History"
        description="Chronological study logs grouped by day."
      />

      <ContentPanel
        title="Study log"
        description={
          sessions.length > 0
            ? `${sessions.length} ${sessions.length === 1 ? 'entry' : 'entries'} recorded.`
            : 'Log study from Overview to build your history.'
        }
      >
        {loading ? (
          <FormLoadingMessage message="Loading study history…" />
        ) : sessions.length === 0 ? (
          <PresentationGuidedEmptyState
            title="No study history yet"
            message={historyHint ?? historyMessage}
            actionLabel="Log from Overview"
            actionHref={habitSectionPath(habitId, 'overview')}
          />
        ) : (
          <div style={{ display: 'grid', gap: 16 }}>
            {[...groupedSessions.entries()].map(([date, daySessions]) => (
              <section key={date}>
                <h3 style={{ margin: '0 0 8px', fontSize: 13, color: 'var(--muted-foreground)' }}>
                  {date}
                </h3>
                <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: 10 }}>
                  {daySessions.map((session) => (
                    <li
                      key={session.logId}
                      style={{
                        padding: '10px 12px',
                        borderRadius: 8,
                        border: '1px solid var(--border)',
                        background: 'var(--surface-muted)',
                        fontSize: 14,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          gap: 12,
                          fontWeight: 600,
                        }}
                      >
                        <span>{session.topic}</span>
                        <span>{session.durationMinutes} min</span>
                      </div>
                      {session.topicCategory ? (
                        <div style={{ marginTop: 4, color: 'var(--muted-foreground)' }}>
                          {formatCategoryLabel(session.topicCategory)}
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </ContentPanel>
    </>
  )
}
