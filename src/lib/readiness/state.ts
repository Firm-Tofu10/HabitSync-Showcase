import type { TrainingIntentResult } from '@/lib/training-intent/types'

import { resolveRecoveryPhase } from './recovery'
import type { ReadinessState } from './types'

function fatigueThreshold(intent: TrainingIntentResult): number {
  switch (intent.profile.fatigueTolerance) {
    case 'low':
      return 40
    case 'moderate':
      return 50
    case 'high':
      return 60
    default:
      return 50
  }
}

function coldScoreThreshold(intent: TrainingIntentResult): number {
  switch (intent.intent) {
    case 'WARMUP':
      return 25
    case 'MAINTAIN':
      return 30
    case 'IMPROVE':
      return 35
    case 'INTENSIVE':
      return 40
    default:
      return 35
  }
}

export function resolveReadinessState(input: {
  score: number
  avgFatigueRate: number | null
  avgWarmupPct: number | null
  nearPeakCount: number
  recoveryPhase: ReturnType<typeof resolveRecoveryPhase>
  trainingIntent: TrainingIntentResult
}): ReadinessState {
  const fatigueLimit = fatigueThreshold(input.trainingIntent)

  if ((input.avgFatigueRate ?? 0) >= fatigueLimit) {
    return 'FATIGUED'
  }

  if (
    input.nearPeakCount >= 2 &&
    (input.avgFatigueRate ?? 0) < 30 &&
    input.score >= 70
  ) {
    return 'PEAK'
  }

  const coldThreshold = coldScoreThreshold(input.trainingIntent)

  if (
    input.recoveryPhase === 'dormant' ||
    (input.avgWarmupPct ?? 0) >= 50 ||
    input.score < coldThreshold
  ) {
    return 'COLD'
  }

  if (
    input.recoveryPhase === 'recovering' ||
    input.recoveryPhase === 'disrupted' ||
    (input.avgWarmupPct !== null && input.avgWarmupPct > 30 && input.score < 60)
  ) {
    return 'WARMING_UP'
  }

  if (input.score >= 55) return 'READY'

  return 'WARMING_UP'
}
