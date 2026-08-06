import { formatScenarioCategoryLabel } from '@/lib/analytics/classification/format'

import type { ReadinessProfile } from '../types'
import type {
  PersonalWarmupSequence,
  ReadyToPlayAssessment,
  ReadyToPlayState,
  WarmupDiminishingReturnsProfile,
} from './types'
import type { WarmupProfileV2 } from '../warmup-profile-v2'

function buildExplanations(input: {
  state: ReadyToPlayState
  readiness: ReadinessProfile
  sequence: PersonalWarmupSequence
  diminishingReturns: WarmupDiminishingReturnsProfile
  coldCategories: string[]
}): string[] {
  const explanations: string[] = []

  switch (input.state) {
    case 'READY':
      explanations.push(
        `${formatScenarioCategoryLabel('clicking')} and core categories appear ready for gameplay.`
      )
      if (input.sequence.totalRuns === 0) {
        explanations.push('Current readiness score supports starting play directly.')
      } else {
        explanations.push(
          'Optional light activation may still help, but additional warm-up historically provides minimal benefit.'
        )
      }
      break
    case 'ALMOST_READY':
      explanations.push(
        `Readiness is building (${input.readiness.score}/100). A short personal sequence should be enough.`
      )
      if (input.coldCategories.length > 0) {
        explanations.push(
          `${input.coldCategories.join(', ')} may need ${input.sequence.totalRuns || 1} more activation run(s).`
        )
      }
      break
    case 'NOT_READY':
      if (input.coldCategories.length > 0) {
        explanations.push(
          `${input.coldCategories[0]} appears cold. ${Math.max(1, input.sequence.totalRuns)} additional run(s) recommended.`
        )
      } else {
        explanations.push(
          'Readiness is below typical play threshold — complete the recommended warm-up sequence first.'
        )
      }
      break
    case 'OVERWARMED':
      explanations.push(
        'Fatigue or extended warm-up patterns detected — additional activation may reduce quality.'
      )
      explanations.push(
        `Stop after ~${input.diminishingReturns.recommendedStopPoint} run(s) and begin main practice.`
      )
      break
  }

  return explanations
}

/**
 * Assess whether the user should stop warming up and start playing.
 * Consumes readiness read-only — does not modify readiness calculations.
 */
export function buildReadyToPlayAssessment(input: {
  readiness: ReadinessProfile
  sequence: PersonalWarmupSequence
  diminishingReturns: WarmupDiminishingReturnsProfile
  warmupProfile: WarmupProfileV2
}): ReadyToPlayAssessment {
  const coldCategories = input.warmupProfile.slowestCategories.map((category) =>
    formatScenarioCategoryLabel(category)
  )

  let state: ReadyToPlayState

  if (input.readiness.state === 'FATIGUED') {
    state = 'OVERWARMED'
  } else if (
    input.readiness.score >= 70 &&
    (input.readiness.state === 'READY' || input.readiness.state === 'PEAK')
  ) {
    state = 'READY'
  } else if (
    input.readiness.score >= 65 &&
    input.diminishingReturns.fatigueOnsetRuns !== null &&
    input.diminishingReturns.fatigueOnsetRuns <= 2 &&
    input.warmupProfile.overallAverageWarmupSessions !== null &&
    input.warmupProfile.overallAverageWarmupSessions > input.diminishingReturns.recommendedStopPoint
  ) {
    state = 'OVERWARMED'
  } else if (
    input.sequence.estimatedReadinessScore >= 70 ||
    (input.readiness.score >= 55 && input.readiness.state !== 'COLD')
  ) {
    state = 'ALMOST_READY'
  } else {
    state = 'NOT_READY'
  }

  const additionalRunsRecommended =
    state === 'READY' || state === 'OVERWARMED'
      ? 0
      : Math.max(
          0,
          Math.min(
            input.diminishingReturns.recommendedStopPoint,
            input.sequence.totalRuns || 1
          )
        )

  return {
    state,
    explanations: buildExplanations({
      state,
      readiness: input.readiness,
      sequence: input.sequence,
      diminishingReturns: input.diminishingReturns,
      coldCategories,
    }),
    additionalRunsRecommended,
    stopAfterRuns:
      state === 'OVERWARMED' || state === 'READY'
        ? input.diminishingReturns.recommendedStopPoint
        : null,
  }
}
