import { buildWaterIntakeAnalytics } from '@/lib/water-intake'
import type { WaterIntakeEntry } from '@/lib/water-intake'

import type { VisualizationModel } from '../models'
import type { PerformanceSnapshotMetric } from '../models/performance-snapshot'
import type { VisualizationBundle, VisualizationProvider } from '../types/provider'
import {
  buildConsistencyCalendar,
  buildDailyTotalTrend,
  buildDistributionSeries,
  buildPerformanceSnapshot,
} from '../translator'
import { sumByDate } from '../utils/date'
import { roundTo } from '../utils/number'
import { mapUpFlatDown } from '../utils/trend'

type WaterAnalytics = ReturnType<typeof buildWaterIntakeAnalytics>

/** Analytics context for the water-intake visualization provider. */
export interface WaterVisualizationContext {
  analytics: WaterAnalytics
  entries: WaterIntakeEntry[]
  referenceDate?: string
}

const ARCHETYPE_ID = 'water_intake' as const

function buildModels(context: WaterVisualizationContext): VisualizationModel[] {
  const { analytics, entries } = context
  const { coaching, currentForm, snapshot } = analytics

  const models: VisualizationModel[] = []

  const snapshotMetrics: PerformanceSnapshotMetric[] = [
    {
      label: 'Today',
      value: `${roundTo(coaching.todayIntakeOz)} / ${roundTo(coaching.dailyGoalOz)} oz`,
      numericValue: coaching.todayIntakeOz,
      trend: mapUpFlatDown(currentForm.trendDirection),
    },
    {
      label: 'Goal completion',
      value: `${roundTo(coaching.goalCompletionPercent)}%`,
      numericValue: coaching.goalCompletionPercent,
    },
    {
      label: 'Streak',
      value: `${coaching.loggingStreak} days`,
      numericValue: coaching.loggingStreak,
    },
    {
      label: 'Avg daily',
      value: `${roundTo(snapshot.averageDailyOz)} oz`,
      numericValue: snapshot.averageDailyOz,
    },
    {
      label: 'Weekly hit rate',
      value: `${roundTo(snapshot.weeklyHitRate)}%`,
      numericValue: snapshot.weeklyHitRate,
    },
  ]
  models.push(
    buildPerformanceSnapshot(snapshotMetrics, {
      id: 'water-performance-snapshot',
      title: 'Hydration Snapshot',
      question: 'How is my hydration today?',
      headlineValue: currentForm.status,
      headlineLabel: currentForm.description,
      archetypeId: ARCHETYPE_ID,
    })
  )

  // Daily intake trend — sum of recorded oz per day.
  const ozByDate = sumByDate(
    entries.map((entry) => ({ date: entry.date, value: entry.amountOz }))
  )
  models.push(
    buildDailyTotalTrend(ozByDate, {
      id: 'water-daily-trend',
      title: 'Daily Intake',
      question: 'Am I hydrating consistently?',
      lineLabel: 'Oz / day',
      unit: 'oz',
      archetypeId: ARCHETYPE_ID,
    })
  )

  // Distribution of daily totals — histogram of recorded per-day oz.
  models.push(
    buildDistributionSeries([...ozByDate.values()], {
      id: 'water-daily-distribution',
      title: 'Daily Intake Spread',
      question: 'How consistent are my daily totals?',
      unit: 'oz',
      binCount: 5,
      archetypeId: ARCHETYPE_ID,
      formatBinLabel: (start, end) => `${roundTo(start)}–${roundTo(end)} oz`,
    })
  )

  // Consistency calendar from recorded logging dates.
  models.push(
    buildConsistencyCalendar(
      entries.map((entry) => entry.date),
      {
        id: 'water-consistency-calendar',
        title: 'Consistency Calendar',
        question: 'Am I building the habit?',
        referenceDate: context.referenceDate,
        archetypeId: ARCHETYPE_ID,
      }
    )
  )

  return models
}

/** Visualization provider for the water-intake archetype. */
export const waterIntakeVisualizationProvider: VisualizationProvider<WaterVisualizationContext> =
  {
    archetypeId: ARCHETYPE_ID,
    label: 'Water Intake',
    build(context): VisualizationBundle {
      return {
        archetypeId: ARCHETYPE_ID,
        models: buildModels(context),
        generatedAt: new Date().toISOString(),
      }
    },
  }
