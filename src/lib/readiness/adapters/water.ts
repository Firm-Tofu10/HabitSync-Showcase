import type { ConsistencyResult } from '@/lib/consistency'
import type { HabitHealthResult } from '@/lib/health'
import type { PerformanceResult } from '@/lib/performance'
import type { SkillResult } from '@/lib/skill'
import type { TrainingIntentResult } from '@/lib/training-intent/types'

import { evaluateReadiness } from '../evaluate'
import type { ReadinessResult } from '../types'

export type WaterReadinessAdapterInput = {
  habitId: string
  referenceDate: string
  trainingIntent: TrainingIntentResult
  consistency: ConsistencyResult
  health: HabitHealthResult
  performance: PerformanceResult
  skill: SkillResult
}

export function evaluateWaterIntakeReadiness(
  input: WaterReadinessAdapterInput
): ReadinessResult {
  return evaluateReadiness(
    {
      habitId: input.habitId,
      archetypeId: 'water_intake',
      referenceDate: input.referenceDate,
    },
    {
      trainingIntent: input.trainingIntent,
      consistency: input.consistency,
      health: input.health,
      performance: input.performance,
      skill: input.skill,
    }
  )
}
