import { computeCategoryTrendSummaries } from '@/lib/analytics/category-trends'
import type { CategoryTrendSummary, SessionRecord } from '@/lib/analytics/types'
import { computeTrendSummaries } from '@/lib/analytics/trends'
import { resolveCalendarReferenceDate } from '@/lib/logs'
import { evaluateAimTrainingPerformance } from '@/lib/performance'
import type { PerformanceRecord, PerformanceResult } from '@/lib/performance'

import { sessionsToCapabilityEvents } from '../aggregate'
import { evaluateSkill } from '../evaluate'
import { percentOfBest } from '../percent'
import type {
  CategoryFormPercentInput,
  CategoryTrendInput,
  SkillResult,
} from '../types'

export type AimSkillAdapterInput = {
  habitId: string
  sessions: SessionRecord[]
  habitPerformance: PerformanceResult
  categoryTrendSummaries?: CategoryTrendSummary[]
  referenceDate: string
}

function currentFormPercentFromPerformanceRecord(
  record: PerformanceRecord
): number | null {
  return percentOfBest(record.currentForm, record.careerBest, record.direction)
}

function mapPerformanceFormPercents(
  habitPerformance: PerformanceResult
): CategoryFormPercentInput[] {
  return habitPerformance.categoryRecords
    .filter((record) => record.scopeType === 'category')
    .map((record) => ({
      category: record.scopeId,
      currentFormPercent: currentFormPercentFromPerformanceRecord(record),
    }))
}

function mapCategoryTrends(
  summaries: CategoryTrendSummary[] | undefined
): CategoryTrendInput[] | undefined {
  if (!summaries || summaries.length === 0) {
    return undefined
  }

  const trends = new Map<string, CategoryTrendInput['trendDirection']>()
  for (const summary of summaries) {
    const existing = trends.get(summary.category)
    if (summary.metricName === 'Score' || existing === undefined) {
      trends.set(summary.category, summary.trendDirection)
    }
  }

  return Array.from(trends.entries()).map(([category, trendDirection]) => ({
    category,
    trendDirection,
  }))
}

export function evaluateAimTrainingSkill(input: AimSkillAdapterInput): SkillResult {
  return evaluateSkill(
    {
      habitId: input.habitId,
      archetypeId: 'aim_training',
      referenceDate: input.referenceDate,
    },
    {
      capabilityEvents: sessionsToCapabilityEvents(input.sessions),
      categoryFormPercents: mapPerformanceFormPercents(input.habitPerformance),
      categoryTrends: mapCategoryTrends(input.categoryTrendSummaries),
    }
  )
}

export { currentFormPercentFromPerformanceRecord, mapPerformanceFormPercents }

/**
 * Convenience builder for UI layers that have sessions but not yet a platform summary.
 * Prefer `habitSkill` from `HabitPlatformSummary` when available.
 */
export function buildAimSkillFromSessions(input: {
  habitId: string
  sessions: SessionRecord[]
  categoryTrendSummaries?: CategoryTrendSummary[]
  referenceDate?: string
}): SkillResult {
  const referenceDate = resolveCalendarReferenceDate(input.referenceDate)
  const categoryTrendSummaries =
    input.categoryTrendSummaries ?? computeCategoryTrendSummaries(input.sessions)
  const habitPerformance = evaluateAimTrainingPerformance({
    habitId: input.habitId,
    sessions: input.sessions,
    trendSummaries: computeTrendSummaries(input.sessions),
    categoryTrendSummaries,
    referenceDate,
  })

  return evaluateAimTrainingSkill({
    habitId: input.habitId,
    sessions: input.sessions,
    habitPerformance,
    categoryTrendSummaries,
    referenceDate,
  })
}
