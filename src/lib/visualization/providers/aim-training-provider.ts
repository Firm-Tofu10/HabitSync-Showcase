import type { CurrentFormOverviewItem } from '@/lib/analytics/current-form'
import type { PracticeRecommendation } from '@/lib/analytics/practice-recommendations'
import type { CategoryTrendSummary, SessionRecord } from '@/lib/analytics/types'
import type { WeaknessFinding } from '@/lib/analytics/weakness-findings'
import type { ReadinessProfile } from '@/lib/training-intent'

import type { VisualizationModel } from '../models'
import type { VisualizationBundle, VisualizationProvider } from '../types/provider'
import {
  buildCategoryHealthModel,
  buildConsistencyCalendar,
  buildMetricTimeline,
  buildReadinessSnapshot,
  buildTrainingDistribution,
  buildWeaknessSnapshot,
  buildWeaknessSnapshotFromFindings,
} from '../translator'

/**
 * Analytics context for the aim-training visualization provider.
 * Every field is an already-computed analytics output (or raw logged data);
 * the provider never fetches or recalculates.
 */
export interface AimTrainingVisualizationContext {
  /** Session records used to plot raw metric timelines. */
  sessions?: SessionRecord[]
  /** Metric to plot for the primary performance timeline. */
  timelineMetric?: {
    metricId?: string
    metricName?: string
    title?: string
    question?: string
  }
  currentFormOverview?: CurrentFormOverviewItem[]
  categoryTrendSummaries?: CategoryTrendSummary[]
  recommendations?: PracticeRecommendation[]
  weaknessFindings?: WeaknessFinding[]
  readiness?: ReadinessProfile | null
  /** Recorded session dates for the consistency calendar. */
  logDates?: Array<string | null | undefined>
  referenceDate?: string
}

const ARCHETYPE_ID = 'aim_training' as const

function buildModels(
  context: AimTrainingVisualizationContext
): VisualizationModel[] {
  const models: VisualizationModel[] = []

  if (context.sessions && context.timelineMetric) {
    models.push(
      buildMetricTimeline(context.sessions, {
        id: 'aim-performance-timeline',
        title: context.timelineMetric.title ?? 'Performance Timeline',
        question: context.timelineMetric.question ?? 'Am I improving?',
        metricId: context.timelineMetric.metricId,
        metricName: context.timelineMetric.metricName,
        archetypeId: ARCHETYPE_ID,
      })
    )
  }

  if (context.currentFormOverview) {
    models.push(
      buildCategoryHealthModel(context.currentFormOverview, {
        id: 'aim-category-health',
        title: 'Category Health',
        question: 'Which skills need work?',
        archetypeId: ARCHETYPE_ID,
      })
    )
  }

  if (context.categoryTrendSummaries) {
    models.push(
      buildTrainingDistribution(context.categoryTrendSummaries, {
        id: 'aim-training-distribution',
        title: 'Training Distribution',
        question: 'Where am I spending practice time?',
        archetypeId: ARCHETYPE_ID,
      })
    )
  }

  if (context.recommendations) {
    models.push(
      buildWeaknessSnapshot(context.recommendations, {
        id: 'aim-weakness-snapshot',
        title: 'Weakness Snapshot',
        question: 'What should I train today?',
        archetypeId: ARCHETYPE_ID,
      })
    )
  } else if (context.weaknessFindings) {
    models.push(
      buildWeaknessSnapshotFromFindings(context.weaknessFindings, {
        id: 'aim-weakness-snapshot',
        title: 'Weakness Snapshot',
        question: 'What should I train today?',
        archetypeId: ARCHETYPE_ID,
      })
    )
  }

  if (context.readiness !== undefined) {
    models.push(
      buildReadinessSnapshot(context.readiness, {
        id: 'aim-readiness',
        title: 'Readiness',
        question: 'Am I ready to perform?',
        archetypeId: ARCHETYPE_ID,
      })
    )
  }

  if (context.logDates) {
    models.push(
      buildConsistencyCalendar(context.logDates, {
        id: 'aim-consistency-calendar',
        title: 'Consistency Calendar',
        question: 'Am I building the habit?',
        referenceDate: context.referenceDate,
        archetypeId: ARCHETYPE_ID,
      })
    )
  }

  return models
}

/** Visualization provider for the aim-training archetype. */
export const aimTrainingVisualizationProvider: VisualizationProvider<AimTrainingVisualizationContext> =
  {
    archetypeId: ARCHETYPE_ID,
    label: 'Aim Training',
    build(context): VisualizationBundle {
      return {
        archetypeId: ARCHETYPE_ID,
        models: buildModels(context),
        generatedAt: new Date().toISOString(),
      }
    },
  }
