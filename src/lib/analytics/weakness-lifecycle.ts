import { resolveCalendarReferenceDate } from '@/lib/logs'
import type { ScenarioCategory } from '@/lib/analytics/classification/types'
import { resolveScenarioClassification } from '@/lib/analytics/classification'
import type { StabilizedTrendMetadata } from './trend-stabilization'
import type { CategoryTrendSummary, LogDisplayRecord, TrendDirection } from './types'
import type { WeaknessFinding } from './weakness-findings'

export type WeaknessLifecycleState = 'active' | 'improving' | 'resolved'

export type WeaknessLifecycleRecord = {
  category: ScenarioCategory
  state: WeaknessLifecycleState
  stateSince: string | null
  resolvedAt: string | null
  evidence: string[]
  activeWeaknessScore: number | null
}

export type WeaknessLifecycleInput = {
  activeWeaknesses: WeaknessFinding[]
  coachingTrendSummaries: CategoryTrendSummary[]
  rawTrendSummaries: CategoryTrendSummary[]
  stabilizedMetadata: StabilizedTrendMetadata[]
  logs: LogDisplayRecord[]
  referenceDate?: string
  resolutionLookbackDays?: number
}

const CORE_CATEGORIES: ScenarioCategory[] = [
  'clicking',
  'tracking',
  'switching',
  'movement',
]

function parseDate(value: string): Date {
  return new Date(`${value}T00:00:00`)
}

function daysSince(date: string, referenceDate: string): number {
  const diffMs =
    parseDate(referenceDate).getTime() - parseDate(date).getTime()
  return Math.floor(diffMs / (1000 * 60 * 60 * 24))
}

function getLogSortDate(log: LogDisplayRecord): string {
  return log.date
}

function lastPracticeDate(
  logs: LogDisplayRecord[],
  category: ScenarioCategory
): string | null {
  let latest: string | null = null

  for (const log of logs) {
    if (!log.scenarioId || !log.scenarioName) continue
    const { category: logCategory } = resolveScenarioClassification({
      scenarioId: log.scenarioId,
      scenarioName: log.scenarioName,
    })
    if (logCategory !== category) continue
    const playedDate = getLogSortDate(log)
    if (!latest || playedDate > latest) {
      latest = playedDate
    }
  }

  return latest
}

function getCoachingTrend(
  summaries: CategoryTrendSummary[],
  category: ScenarioCategory
): CategoryTrendSummary | undefined {
  return (
    summaries.find(
      (summary) => summary.category === category && summary.metricName === 'Score'
    ) ?? summaries.find((summary) => summary.category === category)
  )
}

function buildResolvedEvidence(input: {
  category: ScenarioCategory
  coachingTrend: TrendDirection
  rawTrend: TrendDirection
  lastPlayed: string | null
}): string[] {
  const evidence = [
    `Coaching trend: ${input.coachingTrend}`,
    `Raw trend: ${input.rawTrend}`,
  ]
  if (input.lastPlayed) {
    evidence.push(`Last practice: ${input.lastPlayed}`)
  }
  evidence.push('Category no longer meets active weakness thresholds.')
  return evidence
}

/**
 * Derive explicit weakness lifecycle states for coaching and evaluation.
 * Active weaknesses come from stabilized detection; resolved states cover
 * categories that recovered but are no longer flagged as active weaknesses.
 */
export function buildWeaknessLifecycle(
  input: WeaknessLifecycleInput
): WeaknessLifecycleRecord[] {
  const referenceDate =
    resolveCalendarReferenceDate(input.referenceDate)
  const resolutionLookbackDays = input.resolutionLookbackDays ?? 7
  const activeByCategory = new Map(
    input.activeWeaknesses.map((weakness) => [weakness.category, weakness])
  )
  const metadataByCategory = new Map(
    input.stabilizedMetadata.map((entry) => [entry.category, entry])
  )

  const records: WeaknessLifecycleRecord[] = []

  for (const category of CORE_CATEGORIES) {
    const active = activeByCategory.get(category)
    const coachingTrend = getCoachingTrend(input.coachingTrendSummaries, category)
    const rawTrend = getCoachingTrend(input.rawTrendSummaries, category)
    const meta = metadataByCategory.get(category)
    const lastPlayed = lastPracticeDate(input.logs, category)
    const coachingDirection = coachingTrend?.trendDirection ?? 'insufficient_data'
    const rawDirection = rawTrend?.trendDirection ?? 'insufficient_data'

    if (active) {
      const isImproving =
        coachingDirection === 'improving' ||
        (meta?.coachingTrendDirection === 'improving' && meta.recentlyPracticed)

      records.push({
        category,
        state: isImproving ? 'improving' : 'active',
        stateSince: lastPlayed,
        resolvedAt: null,
        evidence: [
          ...active.reasons,
          `Coaching trend: ${coachingDirection}`,
          `Weakness score: ${active.score}`,
        ],
        activeWeaknessScore: active.score,
      })
      continue
    }

    const practicedRecently =
      lastPlayed !== null &&
      daysSince(lastPlayed, referenceDate) <= resolutionLookbackDays
    const recoveredTrend =
      coachingDirection === 'improving' || coachingDirection === 'stable'
    const rawWasWeak =
      rawDirection === 'declining' ||
      (meta?.rawTrendDirection === 'declining' && meta.suppressDecliningWeakness)

    if (practicedRecently && recoveredTrend && (rawWasWeak || meta?.suppressDecliningWeakness)) {
      records.push({
        category,
        state: 'resolved',
        stateSince: lastPlayed,
        resolvedAt: referenceDate,
        evidence: buildResolvedEvidence({
          category,
          coachingTrend: coachingDirection,
          rawTrend: rawDirection,
          lastPlayed,
        }),
        activeWeaknessScore: null,
      })
    }
  }

  return records.sort((a, b) => a.category.localeCompare(b.category))
}

export function getResolvedWeaknesses(
  records: WeaknessLifecycleRecord[]
): WeaknessLifecycleRecord[] {
  return records.filter((record) => record.state === 'resolved')
}

export function getImprovingWeaknesses(
  records: WeaknessLifecycleRecord[]
): WeaknessLifecycleRecord[] {
  return records.filter((record) => record.state === 'improving')
}
