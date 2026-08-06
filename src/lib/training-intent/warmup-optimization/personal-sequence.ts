import { formatScenarioCategoryLabel } from '@/lib/analytics/classification/format'
import type { ScenarioCategory } from '@/lib/analytics/classification/types'

import type { WarmupProfileV2 } from '../warmup-profile-v2'
import type { ReadinessConfidence, ReadinessState } from '../types'
import {
  buildScenarioWarmupEffectiveness,
  getTopScenariosByCategory,
} from './scenario-effectiveness'
import type {
  PersonalWarmupSequence,
  ScenarioWarmupEffectiveness,
  WarmupDiminishingReturnsProfile,
  WarmupSequenceStep,
} from './types'
import type { PracticeBlock } from '@/lib/analytics/session-context'

function label(category: ScenarioCategory): string {
  return formatScenarioCategoryLabel(category)
}

function repetitionsForScenario(
  scenario: ScenarioWarmupEffectiveness,
  stopPoint: number
): number {
  const attempts = Math.ceil(scenario.averageAttemptsBeforePeak ?? 2)
  return Math.max(1, Math.min(stopPoint, attempts))
}

function estimateReadinessScore(input: {
  baseScore: number
  totalRuns: number
  slowCategoryCount: number
}): number {
  const gainPerRun = 4
  const categoryBonus = input.slowCategoryCount * 3
  return Math.min(
    100,
    Math.round(input.baseScore + input.totalRuns * gainPerRun + categoryBonus)
  )
}

function classifyEstimatedConfidence(
  scenarios: ScenarioWarmupEffectiveness[],
  baseConfidence: ReadinessConfidence
): ReadinessConfidence {
  const avgReliability =
    scenarios.length === 0
      ? 0
      : scenarios.reduce((sum, item) => sum + item.reliability, 0) /
        scenarios.length

  if (avgReliability >= 70 && baseConfidence === 'high') return 'high'
  if (avgReliability >= 50 || baseConfidence === 'medium') return 'medium'
  return 'low'
}

/**
 * Build a personal warm-up sequence ordered by category activation need.
 */
export function buildPersonalWarmupSequence(input: {
  practiceBlocks: PracticeBlock[]
  warmupProfile: WarmupProfileV2
  readinessScore: number
  readinessState: ReadinessState
  readinessConfidence: ReadinessConfidence
  diminishingReturns: WarmupDiminishingReturnsProfile
  suggestedScenarios?: string[]
  priorityCategories?: ScenarioCategory[]
}): PersonalWarmupSequence {
  const scenarios = buildScenarioWarmupEffectiveness(input.practiceBlocks)
  const stopPoint = input.diminishingReturns.recommendedStopPoint

  const activationCategories =
    input.priorityCategories && input.priorityCategories.length > 0
      ? input.priorityCategories
      : input.warmupProfile.slowestCategories.length > 0
        ? input.warmupProfile.slowestCategories
        : (['clicking', 'tracking', 'switching'] as ScenarioCategory[])

  const steps: WarmupSequenceStep[] = []
  const usedScenarios = new Set<string>()

  for (const category of activationCategories) {
    const top = getTopScenariosByCategory(scenarios, category, 1)[0]
    const fallback = input.suggestedScenarios?.find((name) => {
      const match = scenarios.find((item) => item.scenarioName === name)
      return match?.category === category
    })

    const scenarioName = top?.scenarioName ?? fallback
    if (!scenarioName || usedScenarios.has(scenarioName)) continue

    const reps = top
      ? repetitionsForScenario(top, stopPoint)
      : input.readinessState === 'COLD'
        ? Math.min(2, stopPoint)
        : 1

    steps.push({
      scenarioName,
      category,
      repetitions: reps,
      rationale:
        top !== undefined
          ? `Personal effectiveness score ${top.effectivenessScore}/100 in ${label(category)}.`
          : `${label(category)} needs activation based on warm-up profile.`,
    })
    usedScenarios.add(scenarioName)
  }

  if (steps.length === 0 && input.suggestedScenarios?.[0]) {
    const fallbackScenario = scenarios.find(
      (item) => item.scenarioName === input.suggestedScenarios![0]
    )
    steps.push({
      scenarioName: input.suggestedScenarios[0],
      category: fallbackScenario?.category ?? 'clicking',
      repetitions: 1,
      rationale: 'Default activation scenario from coaching recommendations.',
    })
  }

  const selectedScenarios = steps
    .map(
      (step) =>
        scenarios.find((item) => item.scenarioName === step.scenarioName)!
    )
    .filter(Boolean)

  const totalRuns = steps.reduce((sum, step) => sum + step.repetitions, 0)
  const estimatedReadinessScore = estimateReadinessScore({
    baseScore: input.readinessScore,
    totalRuns,
    slowCategoryCount: activationCategories.length,
  })

  const headline =
    steps.length === 0
      ? 'Import more sessions to learn your optimal warm-up sequence.'
      : `Expected readiness after sequence: ~${estimatedReadinessScore}%`

  return {
    steps,
    totalRuns,
    estimatedReadinessScore,
    estimatedReadinessConfidence: classifyEstimatedConfidence(
      selectedScenarios,
      input.readinessConfidence
    ),
    headline,
  }
}

export function formatWarmupSequenceLine(step: WarmupSequenceStep): string {
  return `${step.scenarioName} x${step.repetitions}`
}
