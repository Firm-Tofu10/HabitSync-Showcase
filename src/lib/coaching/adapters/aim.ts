import type { CategoryTrendSummary, LogDisplayRecord, SessionRecord } from '@/lib/analytics/types'
import type { ConsistencyResult } from '@/lib/consistency'
import type { HabitHealthResult } from '@/lib/health'
import type { PerformanceResult } from '@/lib/performance'
import type { ReadinessResult } from '@/lib/readiness'
import type { SkillResult } from '@/lib/skill'
import type { TrainingIntentResult } from '@/lib/training-intent/types'

import { evaluateCoaching } from '../evaluate'
import { runAimCoachingPipeline } from '../pipeline/aim-pipeline'
import type { CoachingResult } from '../types'

export type AimCoachingAdapterInput = {
  habitId: string
  referenceDate: string
  consistency: ConsistencyResult
  health: HabitHealthResult
  performance: PerformanceResult
  skill: SkillResult
  trainingIntent: TrainingIntentResult
  readiness: ReadinessResult
  categoryTrendSummaries: CategoryTrendSummary[]
  logs: LogDisplayRecord[]
  sessions: SessionRecord[]
}

export function evaluateAimTrainingCoaching(
  input: AimCoachingAdapterInput
): CoachingResult {
  const signals = {
    consistency: input.consistency,
    health: input.health,
    performance: input.performance,
    skill: input.skill,
    trainingIntent: input.trainingIntent,
    readiness: input.readiness,
  }

  const pipeline = runAimCoachingPipeline({
    habitId: input.habitId,
    referenceDate: input.referenceDate,
    signals,
    categoryTrendSummaries: input.categoryTrendSummaries,
    logs: input.logs,
    sessions: input.sessions,
  })

  return evaluateCoaching(
    {
      habitId: input.habitId,
      archetypeId: 'aim_training',
      referenceDate: input.referenceDate,
    },
    signals,
    pipeline
  )
}
