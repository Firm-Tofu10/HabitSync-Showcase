import { resolveCalendarReferenceDate } from '@/lib/logs'
import { resolveScenarioClassification } from '@/lib/analytics/classification'
import type { ScenarioCategory } from '@/lib/analytics/classification/types'
import type { PracticeRecommendation } from './practice-recommendations'
import type { LogDisplayRecord } from './types'
import type { WeaknessFinding } from './weakness-findings'

export const DEFAULT_GRACE_WINDOW_DAYS = 2
export const GRACE_SCORE_REDUCTION = 15
export const GRACE_SUPPRESSED_TYPES = new Set(['recover', 'reinforce'])

export type PracticeGraceStatus = {
  category: ScenarioCategory
  lastPracticedDate: string | null
  daysSinceLastPractice: number | null
  withinGraceWindow: boolean
  graceExpiresOn: string | null
}

export type PracticeGraceInput = {
  logs: LogDisplayRecord[]
  referenceDate?: string
  graceWindowDays?: number
}

function parseDate(value: string): Date {
  return new Date(`${value}T00:00:00`)
}

function daysSince(date: string, referenceDate: string): number {
  const diffMs =
    parseDate(referenceDate).getTime() - parseDate(date).getTime()
  return Math.floor(diffMs / (1000 * 60 * 60 * 24))
}

function addDays(date: string, days: number): string {
  const d = parseDate(date)
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

function getLogSortDate(log: LogDisplayRecord): string {
  return log.date
}

/**
 * Detect categories practiced within the grace window.
 * Critical multi-factor weaknesses (e.g. movement neglect) bypass grace downstream.
 */
export function buildPracticeGraceStatuses(
  input: PracticeGraceInput
): PracticeGraceStatus[] {
  const referenceDate =
    resolveCalendarReferenceDate(input.referenceDate)
  const graceWindowDays = input.graceWindowDays ?? DEFAULT_GRACE_WINDOW_DAYS
  const lastByCategory = new Map<ScenarioCategory, string>()

  for (const log of input.logs) {
    if (!log.scenarioId || !log.scenarioName) continue
    const { category } = resolveScenarioClassification({
      scenarioId: log.scenarioId,
      scenarioName: log.scenarioName,
    })
    const playedDate = getLogSortDate(log)
    const existing = lastByCategory.get(category)
    if (!existing || playedDate > existing) {
      lastByCategory.set(category, playedDate)
    }
  }

  return Array.from(lastByCategory.entries())
    .map(([category, lastPracticedDate]) => {
      const daysSinceLastPractice = daysSince(lastPracticedDate, referenceDate)
      const withinGraceWindow = daysSinceLastPractice <= graceWindowDays
      return {
        category,
        lastPracticedDate,
        daysSinceLastPractice,
        withinGraceWindow,
        graceExpiresOn: withinGraceWindow
          ? addDays(lastPracticedDate, graceWindowDays)
          : null,
      }
    })
    .sort((a, b) => a.category.localeCompare(b.category))
}

function isCriticalWeakness(finding: WeaknessFinding | undefined): boolean {
  if (!finding) return false
  return (
    finding.severity === 'high' &&
    (finding.types.includes('multi_factor') || finding.types.includes('neglected'))
  )
}

export type ApplyGraceInput = {
  recommendations: PracticeRecommendation[]
  graceStatuses: PracticeGraceStatus[]
  activeWeaknesses: WeaknessFinding[]
}

/**
 * Reduce urgency for recently practiced categories without hiding critical neglect.
 */
export function applyGraceToRecommendations(
  input: ApplyGraceInput
): PracticeRecommendation[] {
  const graceByCategory = new Map(
    input.graceStatuses.map((status) => [status.category, status])
  )
  const weaknessByCategory = new Map(
    input.activeWeaknesses.map((weakness) => [weakness.category, weakness])
  )

  const adjusted = input.recommendations
    .map((recommendation) => {
      const grace = graceByCategory.get(recommendation.category)
      const weakness = weaknessByCategory.get(recommendation.category)

      if (!grace?.withinGraceWindow) {
        return recommendation
      }

      if (isCriticalWeakness(weakness)) {
        return recommendation
      }

      if (GRACE_SUPPRESSED_TYPES.has(recommendation.recommendationType)) {
        return null
      }

      return {
        ...recommendation,
        recommendationScore: Math.max(
          0,
          recommendation.recommendationScore - GRACE_SCORE_REDUCTION
        ),
        reason: `${recommendation.reason} Recently practiced — urgency reduced.`,
      }
    })
    .filter((recommendation): recommendation is PracticeRecommendation => recommendation !== null)

  return adjusted
    .sort((a, b) => {
      if (b.recommendationScore !== a.recommendationScore) {
        return b.recommendationScore - a.recommendationScore
      }
      return a.priority - b.priority
    })
    .map((recommendation, index) => ({
      ...recommendation,
      priority: index + 1,
    }))
}

export function getGraceStatusForCategory(
  statuses: PracticeGraceStatus[],
  category: ScenarioCategory
): PracticeGraceStatus | undefined {
  return statuses.find((status) => status.category === category)
}
