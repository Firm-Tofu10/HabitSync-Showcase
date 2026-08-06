import type { HabitReadinessSignals } from './types'
import { summarizeSessionContext } from './session-context'

export function computeReadinessConfidence(
  signals: HabitReadinessSignals,
  spread: number
): number {
  const sessionSummary = summarizeSessionContext(signals.sessionContext)

  const contractConfidence =
    signals.consistency.confidence * 0.3 +
    signals.health.confidence * 0.25 +
    signals.performance.confidence * 0.25 +
    signals.skill.confidence * 0.1 +
    signals.trainingIntent.confidence * 0.1

  let confidence = Math.round(contractConfidence)

  if (sessionSummary.sampleCount === 0) {
    confidence = Math.round(confidence * 0.75)
  } else if (sessionSummary.sampleCount < 3) {
    confidence = Math.round(confidence * 0.9)
  }

  if (spread > 25) {
    confidence = Math.round(confidence * 0.9)
  }

  return Math.max(0, Math.min(100, confidence))
}
