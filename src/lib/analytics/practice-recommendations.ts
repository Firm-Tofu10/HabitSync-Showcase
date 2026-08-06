import { resolveCalendarReferenceDate } from '@/lib/logs'
import { resolveScenarioClassification } from '@/lib/analytics/classification'
import { formatScenarioCategoryLabel } from '@/lib/analytics/classification/format'
import type { ScenarioCategory } from '@/lib/analytics/classification/types'
import { CURATED_IMPORTED_SCENARIO_NAMES } from '@/lib/analytics/classification/curated-map'
import type { LogDisplayRecord } from './types'
import type {
  WeaknessEvidence,
  WeaknessFinding,
  WeaknessSeverity,
} from './weakness-findings'
import { WEAKNESS_SCORE_WEIGHTS } from './weakness-findings'

/** Recommendation intent derived from weakness signals. */
export type RecommendationType =
  | 'reinforce'
  | 'recover'
  | 'revisit'
  | 'explore'
  | 'multi_factor'

/** Rule-based practice recommendation for Phase 3.2 / Phase 4 coaching. */
export type PracticeRecommendation = {
  category: ScenarioCategory
  priority: number
  recommendationScore: number
  recommendationType: RecommendationType
  reason: string
  reasons: string[]
  suggestedScenarios: string[]
  supportingEvidence: WeaknessEvidence[]
  weaknessScore: number
  severity: WeaknessSeverity
}

/** Severity bonus applied on top of weakness score. */
export const RECOMMENDATION_SEVERITY_BONUS: Record<WeaknessSeverity, number> = {
  high: 10,
  medium: 5,
  low: 0,
}

export const DEFAULT_MAX_SUGGESTED_SCENARIOS = 3
export const MIN_SESSIONS_FOR_SUFFICIENT_DATA = 3

export type ScenarioPracticeCandidate = {
  scenarioId: string
  scenarioName: string
  category: ScenarioCategory
  sessionCount: number
  lastPlayedDate: string | null
  daysSinceLastPlayed: number | null
  hasSufficientData: boolean
}

export type PracticeRecommendationInput = {
  weaknessFindings: WeaknessFinding[]
  logs: LogDisplayRecord[]
  referenceDate?: string
  maxScenarios?: number
}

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

/** Curated scenario names for a category (taxonomy reference). */
export function getCuratedScenariosForCategory(
  category: ScenarioCategory
): string[] {
  return CURATED_IMPORTED_SCENARIO_NAMES.filter(
    (name) =>
      resolveScenarioClassification({
        scenarioId: name,
        scenarioName: name,
      }).category === category
  )
}

/** Build per-scenario practice candidates from session history. */
export function buildScenarioPracticeCandidates(
  logs: LogDisplayRecord[],
  referenceDate?: string
): ScenarioPracticeCandidate[] {
  const anchor = resolveCalendarReferenceDate(referenceDate)
  const byScenario = new Map<
    string,
    {
      scenarioName: string
      sessionCount: number
      lastPlayedDate: string | null
    }
  >()

  for (const log of logs) {
    if (!log.scenarioId || !log.scenarioName) {
      continue
    }

    const playedDate = getLogSortDate(log)
    const existing = byScenario.get(log.scenarioId)

    if (!existing) {
      byScenario.set(log.scenarioId, {
        scenarioName: log.scenarioName,
        sessionCount: 1,
        lastPlayedDate: playedDate,
      })
      continue
    }

    existing.sessionCount += 1
    if (
      existing.lastPlayedDate === null ||
      playedDate > existing.lastPlayedDate
    ) {
      existing.lastPlayedDate = playedDate
    }
  }

  return Array.from(byScenario.entries()).map(([scenarioId, data]) => {
    const { category } = resolveScenarioClassification({
      scenarioId,
      scenarioName: data.scenarioName,
    })

    const daysSinceLastPlayed = data.lastPlayedDate
      ? daysSince(data.lastPlayedDate, anchor)
      : null

    return {
      scenarioId,
      scenarioName: data.scenarioName,
      category,
      sessionCount: data.sessionCount,
      lastPlayedDate: data.lastPlayedDate,
      daysSinceLastPlayed,
      hasSufficientData: data.sessionCount >= MIN_SESSIONS_FOR_SUFFICIENT_DATA,
    }
  })
}

/**
 * Select scenarios for a weak category.
 *
 * Ranking rules:
 * 1. Belongs to the target category
 * 2. Most neglected first (longest since last session)
 * 3. Prefer scenarios with sufficient historical data (≥3 sessions)
 * 4. Higher session count as tiebreaker
 * 5. Fill remaining slots from played scenarios in category
 */
export function selectScenariosForCategory(
  category: ScenarioCategory,
  candidates: ScenarioPracticeCandidate[],
  maxScenarios = DEFAULT_MAX_SUGGESTED_SCENARIOS
): string[] {
  const inCategory = candidates
    .filter((candidate) => candidate.category === category)
    .sort((a, b) => {
      const daysA = a.daysSinceLastPlayed ?? -1
      const daysB = b.daysSinceLastPlayed ?? -1
      if (daysB !== daysA) {
        return daysB - daysA
      }

      if (a.hasSufficientData !== b.hasSufficientData) {
        return a.hasSufficientData ? -1 : 1
      }

      return b.sessionCount - a.sessionCount
    })

  const selected: string[] = []
  const seen = new Set<string>()

  for (const candidate of inCategory) {
    if (selected.length >= maxScenarios) {
      break
    }

    if (seen.has(candidate.scenarioName)) {
      continue
    }

    seen.add(candidate.scenarioName)
    selected.push(candidate.scenarioName)
  }

  if (selected.length >= maxScenarios) {
    return selected
  }

  const playedNames = new Set(candidates.map((candidate) => candidate.scenarioName))

  for (const name of getCuratedScenariosForCategory(category)) {
    if (selected.length >= maxScenarios) {
      break
    }

    if (seen.has(name) || !playedNames.has(name)) {
      continue
    }

    seen.add(name)
    selected.push(name)
  }

  return selected
}

export function resolveRecommendationType(
  finding: WeaknessFinding
): RecommendationType {
  if (finding.types.includes('multi_factor')) {
    return 'multi_factor'
  }

  if (finding.types.includes('declining')) {
    return 'recover'
  }

  if (finding.types.includes('neglected')) {
    return 'revisit'
  }

  if (
    finding.types.includes('low_volume') ||
    finding.types.includes('insufficient_data')
  ) {
    return 'explore'
  }

  if (finding.recommendationContext.primaryTrendDirection === 'improving') {
    return 'reinforce'
  }

  return 'recover'
}

function buildPrimaryReason(
  finding: WeaknessFinding,
  type: RecommendationType
): string {
  const label = formatScenarioCategoryLabel(finding.category)

  switch (type) {
    case 'recover':
      return `${label} category trend is declining.`
    case 'revisit':
      return `${label} category has not been practiced recently.`
    case 'explore':
      return `${label} category needs more practice volume or trend data.`
    case 'multi_factor':
      return `${label} category shows multiple weakness signals.`
    case 'reinforce':
      return `${label} category is improving and worth reinforcing.`
  }
}

function formatRecommendationType(type: RecommendationType): string {
  switch (type) {
    case 'reinforce':
      return 'Reinforce'
    case 'recover':
      return 'Recover'
    case 'revisit':
      return 'Revisit'
    case 'explore':
      return 'Explore'
    case 'multi_factor':
      return 'Multi-factor'
  }
}

export { formatRecommendationType }

function computeRecommendationScore(finding: WeaknessFinding): number {
  return (
    finding.score + RECOMMENDATION_SEVERITY_BONUS[finding.severity]
  )
}

function buildSupportingEvidence(
  finding: WeaknessFinding,
  suggestedScenarios: string[]
): WeaknessEvidence[] {
  const evidence = [...finding.evidence]

  if (suggestedScenarios.length > 0) {
    evidence.push({
      label: 'Suggested scenarios',
      value: suggestedScenarios.join(', '),
    })
  }

  evidence.push({
    label: 'Weakness score',
    value: String(finding.score),
  })

  return evidence
}

function weaknessFindingToRecommendation(
  finding: WeaknessFinding,
  candidates: ScenarioPracticeCandidate[],
  maxScenarios: number
): PracticeRecommendation {
  const recommendationType = resolveRecommendationType(finding)
  const suggestedScenarios = selectScenariosForCategory(
    finding.category,
    candidates,
    maxScenarios
  )

  return {
    category: finding.category,
    priority: finding.priority,
    recommendationScore: computeRecommendationScore(finding),
    recommendationType,
    reason: buildPrimaryReason(finding, recommendationType),
    reasons: [...finding.reasons],
    suggestedScenarios,
    supportingEvidence: buildSupportingEvidence(finding, suggestedScenarios),
    weaknessScore: finding.score,
    severity: finding.severity,
  }
}

/**
 * Generate practice recommendations from weakness findings and session history.
 * Rule-based only — no AI or natural-language coaching.
 */
export function generatePracticeRecommendations(
  input: PracticeRecommendationInput
): PracticeRecommendation[] {
  const referenceDate =
    resolveCalendarReferenceDate(input.referenceDate)
  const maxScenarios = input.maxScenarios ?? DEFAULT_MAX_SUGGESTED_SCENARIOS
  const candidates = buildScenarioPracticeCandidates(input.logs, referenceDate)

  return input.weaknessFindings
    .map((finding) =>
      weaknessFindingToRecommendation(finding, candidates, maxScenarios)
    )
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

/**
 * Phase 4 readiness: coaching engine consumes recommendation objects.
 * CoachingMessage generation is intentionally not implemented here.
 */
export function buildCoachingMessageSeed(
  recommendation: PracticeRecommendation
): {
  category: ScenarioCategory
  recommendationType: RecommendationType
  reason: string
  suggestedScenarios: string[]
  evidence: WeaknessEvidence[]
  recommendationScore: number
} {
  return {
    category: recommendation.category,
    recommendationType: recommendation.recommendationType,
    reason: recommendation.reason,
    suggestedScenarios: recommendation.suggestedScenarios,
    evidence: recommendation.supportingEvidence,
    recommendationScore: recommendation.recommendationScore,
  }
}

/** Documented recommendation scoring reference (mirrors weakness weights). */
export const RECOMMENDATION_SCORE_REFERENCE = WEAKNESS_SCORE_WEIGHTS
