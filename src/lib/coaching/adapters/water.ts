import type { ConsistencyResult } from '@/lib/consistency'
import type { HabitHealthResult } from '@/lib/health'
import type { PerformanceResult } from '@/lib/performance'
import type { ReadinessResult } from '@/lib/readiness'
import type { SkillResult } from '@/lib/skill'
import type { TrainingIntentResult } from '@/lib/training-intent/types'

import { evaluateCoaching } from '../evaluate'
import {
  buildLifestyleDailySummary,
  buildLifestyleExplainability,
  EMPTY_PRESCRIPTION_PLAN,
} from '../pipeline/lifestyle-pipeline'
import type { CoachingResult } from '../types'

export type WaterCoachingAdapterInput = {
  habitId: string
  referenceDate: string
  consistency: ConsistencyResult
  health: HabitHealthResult
  performance: PerformanceResult
  skill: SkillResult
  trainingIntent: TrainingIntentResult
  readiness: ReadinessResult
}

const WATER_FOCUS: Record<TrainingIntentResult['intent'], string> = {
  MAINTAIN: 'Log steady hydration throughout the day.',
  IMPROVE: 'Hit your daily goal before evening with spaced logs.',
  INTENSIVE: 'Front-load hydration early to build consistency momentum.',
  WARMUP: 'Log a glass now to restart your hydration rhythm.',
}

export function evaluateWaterIntakeCoaching(
  input: WaterCoachingAdapterInput
): CoachingResult {
  const signals = {
    consistency: input.consistency,
    health: input.health,
    performance: input.performance,
    skill: input.skill,
    trainingIntent: input.trainingIntent,
    readiness: input.readiness,
  }

  return evaluateCoaching(
    {
      habitId: input.habitId,
      archetypeId: 'water_intake',
      referenceDate: input.referenceDate,
    },
    signals,
    {
      prescription: EMPTY_PRESCRIPTION_PLAN,
      prioritizedFindings: [],
      dailySummary: buildLifestyleDailySummary({
        referenceDate: input.referenceDate,
        signals,
        archetypeLabel: 'Hydration',
        focusByIntent: WATER_FOCUS,
        // Initiative 2F — prefer platform Lifestyle consistency narration when
        // the engine produced a canonical streak. Water-specific hydration
        // insights (under-target, goal completion, etc.) remain in water-intake.
        adoptCanonicalConsistencyNarrative: true,
      }),
      explainability: buildLifestyleExplainability(signals, {
        adoptCanonicalConsistencyNarrative: true,
      }),
      insights: [],
      narratives: [],
    }
  )
}
