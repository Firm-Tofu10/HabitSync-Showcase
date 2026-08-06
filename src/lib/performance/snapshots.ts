import { resolveCalendarReferenceDate } from '@/lib/logs'
import type { CategoryActivitySummary, TrendDirection } from '@/lib/analytics/types'

import type { CategoryFormFlag, CategoryFormSnapshot } from './types'

export type CategoryFormOptions = {
  /** Days without a session before a category is considered neglected. */
  neglectedAfterDays?: number
  /** Minimum sessions before a category is considered adequately sampled. */
  lowVolumeSessionThreshold?: number
  /** Reference date for neglect calculation (defaults to today). */
  referenceDate?: string
}

const DEFAULT_NEGLECTED_AFTER_DAYS = 14
const DEFAULT_LOW_VOLUME_SESSION_THRESHOLD = 6

function parseDate(value: string): Date {
  return new Date(`${value}T00:00:00`)
}

function daysSince(date: string, referenceDate: string): number {
  const diffMs =
    parseDate(referenceDate).getTime() - parseDate(date).getTime()
  return Math.floor(diffMs / (1000 * 60 * 60 * 24))
}

function trendDirectionToFlag(
  direction: TrendDirection
): CategoryFormFlag | null {
  switch (direction) {
    case 'improving':
      return 'improving'
    case 'declining':
      return 'declining'
    case 'stable':
      return 'stable'
    case 'insufficient_data':
      return 'insufficient_data'
  }
}

/**
 * Build category form snapshots from activity summaries.
 * Spec: docs/architecture/system-specifications/performance.md
 */
export function buildCategoryFormSnapshots(
  summaries: CategoryActivitySummary[],
  options: CategoryFormOptions = {}
): CategoryFormSnapshot[] {
  const neglectedAfterDays =
    options.neglectedAfterDays ?? DEFAULT_NEGLECTED_AFTER_DAYS
  const lowVolumeSessionThreshold =
    options.lowVolumeSessionThreshold ?? DEFAULT_LOW_VOLUME_SESSION_THRESHOLD
  const referenceDate = resolveCalendarReferenceDate(options.referenceDate)

  return summaries.map((summary) => {
    const flags = new Set<CategoryFormFlag>()
    const trendFlag = trendDirectionToFlag(summary.trendStatus)

    if (trendFlag) {
      flags.add(trendFlag)
    }

    if (summary.sessionSampleCount < lowVolumeSessionThreshold) {
      flags.add('low_volume')
    }

    if (
      summary.lastSessionDate &&
      daysSince(summary.lastSessionDate, referenceDate) > neglectedAfterDays
    ) {
      flags.add('neglected')
    }

    if (!summary.lastSessionDate) {
      flags.add('neglected')
    }

    return {
      category: summary.category,
      flags: Array.from(flags),
      sessionSampleCount: summary.sessionSampleCount,
      scenarioCount: summary.scenarioCount,
      lastSessionDate: summary.lastSessionDate,
      primaryTrendDirection: summary.trendStatus,
    }
  })
}

export function getImprovingCategories(
  snapshots: CategoryFormSnapshot[]
): CategoryFormSnapshot[] {
  return snapshots.filter((snapshot) => snapshot.flags.includes('improving'))
}

export function getDecliningCategories(
  snapshots: CategoryFormSnapshot[]
): CategoryFormSnapshot[] {
  return snapshots.filter((snapshot) => snapshot.flags.includes('declining'))
}

export function getNeglectedCategories(
  snapshots: CategoryFormSnapshot[]
): CategoryFormSnapshot[] {
  return snapshots.filter((snapshot) => snapshot.flags.includes('neglected'))
}

export function getLowVolumeCategories(
  snapshots: CategoryFormSnapshot[]
): CategoryFormSnapshot[] {
  return snapshots.filter((snapshot) => snapshot.flags.includes('low_volume'))
}

/**
 * Coaching readiness: recommendation engine can consume snapshots
 * and prioritize categories by declining + neglected + low_volume flags.
 */
export function rankCategoriesForCoachingPriority(
  snapshots: CategoryFormSnapshot[]
): CategoryFormSnapshot[] {
  const priorityScore = (snapshot: CategoryFormSnapshot): number => {
    let score = 0
    if (snapshot.flags.includes('declining')) score += 3
    if (snapshot.flags.includes('neglected')) score += 2
    if (snapshot.flags.includes('low_volume')) score += 1
    if (snapshot.flags.includes('insufficient_data')) score += 1
    return score
  }

  return [...snapshots].sort((a, b) => priorityScore(b) - priorityScore(a))
}
