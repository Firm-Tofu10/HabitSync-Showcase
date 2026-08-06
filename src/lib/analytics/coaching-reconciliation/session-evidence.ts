import { resolveCalendarReferenceDate } from '@/lib/logs'
import { resolveScenarioClassification } from '@/lib/analytics/classification'
import type { ScenarioCategory } from '@/lib/analytics/classification/types'

import type { PracticeBlock } from '../session-context'
import type { LogDisplayRecord } from '../types'
import type { CategorySessionEvidence, SessionEvidenceStrength } from './types'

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

function blockDate(block: PracticeBlock): string {
  return block.startTime.slice(0, 10)
}

function scoreImprovementPercent(block: PracticeBlock): number | null {
  const first = block.formProfile.firstAttemptForm
  const peak = block.formProfile.blockPeakForm
  if (first === null || peak === null || first <= 0) {
    return null
  }
  return ((peak - first) / first) * 100
}

function classifyBlockOutcome(block: PracticeBlock): SessionEvidenceStrength {
  const improvement = scoreImprovementPercent(block)
  const peakPos = block.peakProfile.peakPositionInBlock

  if (block.fatigueProfile.fatigueDetected && (improvement ?? 0) < 3) {
    return 'weak'
  }

  if (improvement !== null && improvement >= 8) {
    return 'strong'
  }

  if (
    peakPos === 1 ||
    (improvement !== null && improvement >= 3) ||
    (peakPos !== null && peakPos <= 2 && improvement !== null && improvement >= 0)
  ) {
    return 'moderate'
  }

  if (improvement !== null && improvement > 0) {
    return 'moderate'
  }

  return 'weak'
}

export function isPositivePracticeBlock(block: PracticeBlock): boolean {
  const outcome = classifyBlockOutcome(block)
  return outcome === 'strong' || outcome === 'moderate'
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

/**
 * Coaching-only weighting of recent block performance — does not alter session context analytics.
 */
export function buildCategorySessionEvidence(input: {
  practiceBlocks: PracticeBlock[]
  logs: LogDisplayRecord[]
  referenceDate?: string
  lookbackDays?: number
}): CategorySessionEvidence[] {
  const referenceDate =
    resolveCalendarReferenceDate(input.referenceDate)
  const lookbackDays = input.lookbackDays ?? 7

  return CORE_CATEGORIES.map((category) => {
    const recentBlocks = input.practiceBlocks.filter((block) => {
      if (block.category !== category) return false
      const date = blockDate(block)
      return daysSince(date, referenceDate) <= lookbackDays
    })

    const positiveBlocks = recentBlocks.filter(isPositivePracticeBlock)
    const improvements = recentBlocks
      .map(scoreImprovementPercent)
      .filter((value): value is number => value !== null)

    const averageScoreImprovementPercent =
      improvements.length > 0
        ? improvements.reduce((sum, value) => sum + value, 0) / improvements.length
        : null

    const strongestOutcome = recentBlocks.reduce<SessionEvidenceStrength>(
      (best, block) => {
        const outcome = classifyBlockOutcome(block)
        if (outcome === 'strong') return 'strong'
        if (outcome === 'moderate' && best !== 'strong') return 'moderate'
        if (outcome === 'weak' && best === 'none') return 'weak'
        return best
      },
      'none'
    )

    const lastPracticeDateValue = lastPracticeDate(input.logs, category)

    return {
      category,
      recentBlockCount: recentBlocks.length,
      positiveBlockCount: positiveBlocks.length,
      lastPracticeDate: lastPracticeDateValue,
      daysSinceLastPractice:
        lastPracticeDateValue !== null
          ? daysSince(lastPracticeDateValue, referenceDate)
          : null,
      averageScoreImprovementPercent,
      strongestOutcome,
      recentScenarios: [
        ...new Set(recentBlocks.map((block) => block.scenarioName)),
      ],
    }
  })
}
