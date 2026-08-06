import { formatScenarioCategoryLabel } from '@/lib/analytics/classification/format'

import type { TrainingIntent } from '../types'
import type {
  IntentWarmupAdaptation,
  PersonalWarmupSequence,
  ReadyToPlayAssessment,
  WarmupSequenceStep,
} from './types'

function trimSequence(
  steps: WarmupSequenceStep[],
  maxRuns: number
): WarmupSequenceStep[] {
  const trimmed: WarmupSequenceStep[] = []
  let runs = 0

  for (const step of steps) {
    if (runs >= maxRuns) break
    const allowed = Math.min(step.repetitions, maxRuns - runs)
    if (allowed <= 0) continue
    trimmed.push({ ...step, repetitions: allowed })
    runs += allowed
  }

  return trimmed
}

function rebuildSequence(
  steps: WarmupSequenceStep[],
  estimatedReadinessScore: number,
  headline: string
): PersonalWarmupSequence {
  return {
    steps,
    totalRuns: steps.reduce((sum, step) => sum + step.repetitions, 0),
    estimatedReadinessScore,
    estimatedReadinessConfidence: 'medium',
    headline,
  }
}

/**
 * Adapt personal warm-up output to the selected training intent.
 */
export function adaptWarmupOptimizationForIntent(input: {
  intent: TrainingIntent
  sequence: PersonalWarmupSequence
  readyToPlay: ReadyToPlayAssessment
  recommendedStopPoint: number
}): IntentWarmupAdaptation {
  const guidanceLines: string[] = []
  let adaptedSequence = input.sequence

  switch (input.intent) {
    case 'WARMUP': {
      guidanceLines.push(
        'Complete the full personal sequence before competitive play.'
      )
      if (input.readyToPlay.state === 'NOT_READY') {
        guidanceLines.push(
          `${input.readyToPlay.additionalRunsRecommended} additional activation run(s) recommended.`
        )
      }
      break
    }
    case 'IMPROVE': {
      adaptedSequence = rebuildSequence(
        trimSequence(input.sequence.steps, Math.max(2, input.recommendedStopPoint)),
        Math.max(input.sequence.estimatedReadinessScore - 5, input.sequence.estimatedReadinessScore),
        input.sequence.headline
      )
      guidanceLines.push(
        'Use a short activation block, then shift into weakness-focused training.'
      )
      break
    }
    case 'MAINTAIN': {
      adaptedSequence = rebuildSequence(
        trimSequence(input.sequence.steps, 2),
        input.sequence.estimatedReadinessScore,
        'Minimal warm-up — preserve skill with low volume.'
      )
      guidanceLines.push(
        'Keep warm-up brief — one familiar scenario per slow category is enough.'
      )
      break
    }
    case 'INTENSIVE': {
      adaptedSequence = rebuildSequence(
        trimSequence(input.sequence.steps, input.recommendedStopPoint),
        input.sequence.estimatedReadinessScore,
        input.sequence.headline
      )
      guidanceLines.push(
        `Stop warm-up by run ${input.recommendedStopPoint} to preserve energy for high-volume work.`
      )
      if (input.readyToPlay.state === 'OVERWARMED') {
        guidanceLines.push('Avoid over-warming — fatigue risk rises with extended activation.')
      }
      break
    }
  }

  if (input.readyToPlay.state === 'READY') {
    guidanceLines.push(
      `${formatScenarioCategoryLabel('clicking')} appears ready — you may shorten warm-up if time is limited.`
    )
  }

  return {
    intent: input.intent,
    sequence: adaptedSequence,
    readyToPlay: input.readyToPlay,
    guidanceLines,
  }
}
