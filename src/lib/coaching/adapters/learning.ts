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

export type LearningCoachingAdapterInput = {
  habitId: string
  referenceDate: string
  consistency: ConsistencyResult
  health: HabitHealthResult
  performance: PerformanceResult
  skill: SkillResult
  trainingIntent: TrainingIntentResult
  readiness: ReadinessResult
}

const LEARNING_FOCUS: Record<
  TrainingIntentResult['intent'],
  string
> = {
  MAINTAIN: 'Protect your study rhythm with a focused review session.',
  IMPROVE: 'Target your weakest topic with one deliberate study block.',
  INTENSIVE: 'Schedule a high-volume study sprint with recovery breaks.',
  WARMUP: 'Start with a short review to rebuild study momentum.',
}

export function evaluateLearningCoaching(
  input: LearningCoachingAdapterInput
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
      archetypeId: 'learning',
      referenceDate: input.referenceDate,
    },
    signals,
    {
      prescription: EMPTY_PRESCRIPTION_PLAN,
      prioritizedFindings: [],
      dailySummary: buildLifestyleDailySummary({
        referenceDate: input.referenceDate,
        signals,
        archetypeLabel: 'Learning',
        focusByIntent: LEARNING_FOCUS,
        // Initiative 2B — Learning's narration adopts the canonical Streak.
        // Water opted in under Initiative 2F; Checkoff remains deferred.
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
