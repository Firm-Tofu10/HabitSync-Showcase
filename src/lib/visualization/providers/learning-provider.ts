import { buildLearningAnalytics } from '@/lib/learning'
import type { StudySessionEntry } from '@/lib/learning'

import type { VisualizationModel } from '../models'
import type { PerformanceSnapshotMetric } from '../models/performance-snapshot'
import type { VisualizationBundle, VisualizationProvider } from '../types/provider'
import {
  buildBarSeries,
  buildConsistencyCalendar,
  buildDailyTotalTrend,
  buildDistributionSeries,
  buildPerformanceSnapshot,
} from '../translator'
import { sumByDate } from '../utils/date'
import { mapUpFlatDown } from '../utils/trend'
import { roundTo } from '../utils/number'

type LearningAnalytics = ReturnType<typeof buildLearningAnalytics>

/** Analytics context for the learning visualization provider. */
export interface LearningVisualizationContext {
  analytics: LearningAnalytics
  sessions: StudySessionEntry[]
  referenceDate?: string
}

const ARCHETYPE_ID = 'learning' as const

function buildModels(context: LearningVisualizationContext): VisualizationModel[] {
  const { analytics, sessions } = context
  const { currentForm, evaluation, snapshot } = analytics

  const models: VisualizationModel[] = []

  // Performance snapshot — reuses computed current-form / evaluation values.
  const snapshotMetrics: PerformanceSnapshotMetric[] = [
    {
      label: 'Weekly study',
      value: `${roundTo(currentForm.weeklyStudyMinutes)} min`,
      numericValue: currentForm.weeklyStudyMinutes,
      trend: mapUpFlatDown(currentForm.trendDirection),
    },
    {
      label: 'Study-day streak',
      value: `${currentForm.studyDayStreak} days`,
      numericValue: currentForm.studyDayStreak,
    },
    {
      label: 'Lesson completion',
      value: `${roundTo(currentForm.lessonCompletionRate)}%`,
      numericValue: currentForm.lessonCompletionRate,
    },
    {
      label: 'Consistency',
      value: `${roundTo(snapshot.consistencyScore)}`,
      numericValue: snapshot.consistencyScore,
    },
    {
      label: 'Effectiveness',
      value: `${roundTo(evaluation.effectivenessScore)}`,
      numericValue: evaluation.effectivenessScore,
    },
  ]
  models.push(
    buildPerformanceSnapshot(snapshotMetrics, {
      id: 'learning-performance-snapshot',
      title: 'Study Snapshot',
      question: 'How is my study going right now?',
      headlineValue: currentForm.status,
      headlineLabel: currentForm.description,
      archetypeId: ARCHETYPE_ID,
    })
  )

  // Study minutes per day — sum of recorded durations by date.
  const minutesByDate = sumByDate(
    sessions.map((session) => ({
      date: session.date,
      value: session.durationMinutes,
    }))
  )
  models.push(
    buildDailyTotalTrend(minutesByDate, {
      id: 'learning-minutes-trend',
      title: 'Study Minutes',
      question: 'Am I studying consistently?',
      lineLabel: 'Minutes / day',
      unit: 'min',
      archetypeId: ARCHETYPE_ID,
    })
  )

  // Session-length distribution — histogram of recorded durations.
  models.push(
    buildDistributionSeries(
      sessions.map((session) => session.durationMinutes),
      {
        id: 'learning-session-length',
        title: 'Study Block Lengths',
        question: 'How long are my typical study blocks?',
        unit: 'min',
        binCount: 5,
        archetypeId: ARCHETYPE_ID,
        formatBinLabel: (start, end) => `${roundTo(start)}–${roundTo(end)} min`,
      }
    )
  )

  // Topic distribution — counts of recorded topic categories.
  const topicCounts = new Map<string, number>()
  for (const session of sessions) {
    const key = session.topicCategory ?? session.topic ?? 'other'
    topicCounts.set(key, (topicCounts.get(key) ?? 0) + 1)
  }
  models.push(
    buildBarSeries(
      [...topicCounts.entries()].map(([topic, count]) => ({
        label: topic,
        value: count,
        sublabel: `${count} blocks`,
      })),
      {
        id: 'learning-topic-distribution',
        title: 'Topic Focus',
        question: 'What am I studying?',
        axisLabel: 'Study blocks',
        orientation: 'horizontal',
        archetypeId: ARCHETYPE_ID,
      }
    )
  )

  // Consistency calendar from recorded study dates.
  models.push(
    buildConsistencyCalendar(
      sessions.map((session) => session.date),
      {
        id: 'learning-consistency-calendar',
        title: 'Consistency Calendar',
        question: 'Am I building the habit?',
        referenceDate: context.referenceDate,
        archetypeId: ARCHETYPE_ID,
      }
    )
  )

  return models
}

/** Visualization provider for the learning archetype. */
export const learningVisualizationProvider: VisualizationProvider<LearningVisualizationContext> =
  {
    archetypeId: ARCHETYPE_ID,
    label: 'Learning',
    build(context): VisualizationBundle {
      return {
        archetypeId: ARCHETYPE_ID,
        models: buildModels(context),
        generatedAt: new Date().toISOString(),
      }
    },
  }
