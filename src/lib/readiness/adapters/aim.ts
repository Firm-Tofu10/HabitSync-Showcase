import { buildSessionContextAnalytics } from '@/lib/analytics/session-context'
import type { SessionRecord } from '@/lib/analytics/types'
import type { ConsistencyResult } from '@/lib/consistency'
import type { HabitHealthResult } from '@/lib/health'
import type { PerformanceResult } from '@/lib/performance'
import type { SkillResult } from '@/lib/skill'
import type { TrainingIntentResult } from '@/lib/training-intent/types'

import { evaluateReadiness } from '../evaluate'
import type { ReadinessResult } from '../types'
import { mapSessionContextOverview } from './session-context'

export type AimReadinessAdapterInput = {
  habitId: string
  referenceDate: string
  trainingIntent: TrainingIntentResult
  consistency: ConsistencyResult
  health: HabitHealthResult
  performance: PerformanceResult
  skill: SkillResult
  sessions: SessionRecord[]
}

export function evaluateAimTrainingReadiness(
  input: AimReadinessAdapterInput
): ReadinessResult {
  const sessionContext = mapSessionContextOverview(
    buildSessionContextAnalytics(input.sessions).overviewItems
  )

  return evaluateReadiness(
    {
      habitId: input.habitId,
      archetypeId: 'aim_training',
      referenceDate: input.referenceDate,
    },
    {
      trainingIntent: input.trainingIntent,
      consistency: input.consistency,
      health: input.health,
      performance: input.performance,
      skill: input.skill,
      sessionContext,
    }
  )
}
