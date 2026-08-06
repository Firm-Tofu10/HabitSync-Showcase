import type { ConsistencyResult } from '@/lib/consistency'
import type { HabitHealthResult } from '@/lib/health'
import type { PerformanceResult } from '@/lib/performance'
import type { SkillResult } from '@/lib/skill'
import type { TrainingIntentResult } from '@/lib/training-intent/types'

import { countFormStatus } from './form-signals'
import { recoveryPenalty } from './recovery'
import { summarizeSessionContext } from './session-context'

function intentScoreAdjustment(intent: TrainingIntentResult): number {
  switch (intent.intent) {
    case 'WARMUP':
      return 10
    case 'MAINTAIN':
      return 5
    case 'IMPROVE':
      return 0
    case 'INTENSIVE':
      return -5
    default:
      return 0
  }
}

function skillContextAdjustment(skill: SkillResult): number {
  if (skill.confidence < 50 || skill.records.length === 0) {
    return 0
  }

  const topRating = skill.records.reduce<number | null>((best, record) => {
    if (record.skillRating === null) return best
    if (best === null || record.skillRating > best) return record.skillRating
    return best
  }, null)

  if (topRating === null) return 0
  if (topRating >= 75) return 3
  if (topRating >= 60) return 1
  return 0
}

function healthStabilityAdjustment(health: HabitHealthResult): number {
  if (health.healthState === 'THRIVING') return 8
  if (health.healthState === 'STABLE') return 4
  if (health.healthState === 'AT_RISK') return -4
  if (health.healthState === 'DECLINING') return -8
  if (health.healthState === 'CRITICAL') return -12
  return 0
}

/**
 * Deterministic readiness score from Tier 1 contracts.
 * Uses attendanceRate30d + longTermConsistencyScore — not streak-only composites.
 */
export function computeReadinessScore(input: {
  trainingIntent: TrainingIntentResult
  consistency: ConsistencyResult
  health: HabitHealthResult
  performance: PerformanceResult
  skill: SkillResult
  avgWarmupPct: number | null
  avgFatigueRate: number | null
}): number {
  let score = 55

  if (input.avgWarmupPct !== null) {
    if (input.avgWarmupPct <= 20) score += 20
    else if (input.avgWarmupPct <= 35) score += 10
    else if (input.avgWarmupPct >= 50) score -= 15
  }

  if (input.avgFatigueRate !== null) {
    if (input.avgFatigueRate < 25) score += 10
    else if (input.avgFatigueRate >= 50) score -= 20
    else if (input.avgFatigueRate >= 35) score -= 10
  }

  const nearPeakCount = countFormStatus(input.performance, 'NEAR_PEAK')
  const belowBaselineCount = countFormStatus(input.performance, 'BELOW_BASELINE')

  score += nearPeakCount * 8
  score -= belowBaselineCount * 10

  score += Math.round(input.consistency.attendanceRate30d * 35)
  score += Math.round(input.consistency.longTermConsistencyScore * 0.1)
  score -= recoveryPenalty(input.health)
  score += healthStabilityAdjustment(input.health)
  score += intentScoreAdjustment(input.trainingIntent)
  score += skillContextAdjustment(input.skill)

  return Math.max(0, Math.min(100, Math.round(score)))
}

export function buildScoreInputs(signals: {
  trainingIntent: TrainingIntentResult
  consistency: ConsistencyResult
  health: HabitHealthResult
  performance: PerformanceResult
  skill: SkillResult
  sessionContext?: import('./types').SessionContextSignal[]
}) {
  const sessionSummary = summarizeSessionContext(signals.sessionContext)

  return {
    trainingIntent: signals.trainingIntent,
    consistency: signals.consistency,
    health: signals.health,
    performance: signals.performance,
    skill: signals.skill,
    avgWarmupPct: sessionSummary.avgWarmupPct,
    avgFatigueRate: sessionSummary.avgFatigueRate,
    nearPeakCount: countFormStatus(signals.performance, 'NEAR_PEAK'),
    belowBaselineCount: countFormStatus(signals.performance, 'BELOW_BASELINE'),
    sessionSummary,
  }
}
