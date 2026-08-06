import type { AugmentedCoachNarrative } from '@/lib/human-performance/coaching-augmentation'

import type { IntentCoachingGuidance } from '../coaching-intent-augmentation'
import { formatWarmupSequenceLine } from './personal-sequence'
import type { PersonalWarmupSummary } from './types'

function formatReadyState(state: PersonalWarmupSummary['readyToPlay']['state']): string {
  switch (state) {
    case 'NOT_READY':
      return 'Not ready'
    case 'ALMOST_READY':
      return 'Almost ready'
    case 'READY':
      return 'Ready'
    case 'OVERWARMED':
      return 'Over-warmed'
  }
}

/**
 * Reference warm-up optimization in intent coaching guidance without altering readiness.
 */
export function enrichGuidanceWithWarmupOptimization(
  guidance: IntentCoachingGuidance,
  summary: PersonalWarmupSummary
): IntentCoachingGuidance {
  const sequenceText =
    summary.sequence.steps.length > 0
      ? summary.sequence.steps.map(formatWarmupSequenceLine).join(' → ')
      : 'No personal sequence learned yet.'

  return {
    ...guidance,
    guidanceLines: [
      ...guidance.guidanceLines,
      `Personal warm-up: ${sequenceText}.`,
      `Ready-to-play: ${formatReadyState(summary.readyToPlay.state)} — ${summary.readyToPlay.explanations[0] ?? summary.headline}`,
      ...(summary.diminishingReturns.warnings[0]
        ? [summary.diminishingReturns.warnings[0]!]
        : []),
      ...summary.intentAdaptation.guidanceLines.slice(0, 1),
    ],
  }
}

/**
 * Add warm-up effectiveness context to AI coach narratives — read-only reference layer.
 */
export function enrichNarrativesWithWarmupOptimization(
  narratives: AugmentedCoachNarrative[],
  summary: PersonalWarmupSummary
): AugmentedCoachNarrative[] {
  if (narratives.length === 0) return narratives

  const topScenario = summary.topScenarios[0]
  const sequenceText =
    summary.sequence.steps.length > 0
      ? summary.sequence.steps.slice(0, 3).map(formatWarmupSequenceLine).join(', ')
      : null

  const warmupNote = [
    topScenario
      ? `Most effective warm-up scenario: ${topScenario.scenarioName} (${topScenario.effectivenessScore}/100).`
      : null,
    sequenceText ? `Recommended sequence: ${sequenceText}.` : null,
    `Ready-to-play assessment: ${formatReadyState(summary.readyToPlay.state)}.`,
  ]
    .filter(Boolean)
    .join(' ')

  return narratives.map((narrative, index) => {
    if (index !== 0) return narrative
    return {
      ...narrative,
      explanation: `${narrative.explanation} Warm-up optimization note: ${warmupNote}`,
    }
  })
}
