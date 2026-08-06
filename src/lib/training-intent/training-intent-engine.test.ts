import { describe, expect, it } from 'vitest'

import {
  evaluateTrainingIntent,
  evaluateAimTrainingIntent,
  evaluateLearningTrainingIntent,
  evaluateWaterIntakeTrainingIntent,
  resolveIntentPlanningParameters,
  TRAINING_INTENT_ENGINE_VERSION,
} from './index'

const REFERENCE_DATE = '2026-06-10'
const HABIT_ID = 'habit-1'

describe('evaluateTrainingIntent', () => {
  it('is deterministic for the same inputs', () => {
    const context = {
      habitId: HABIT_ID,
      archetypeId: 'aim_training' as const,
      referenceDate: REFERENCE_DATE,
    }
    const signals = {
      selectedIntent: 'IMPROVE' as const,
      userDeclared: true,
    }

    const first = evaluateTrainingIntent(context, signals)
    const second = evaluateTrainingIntent(context, signals)

    expect(first).toEqual(second)
  })

  it('assigns confidence 100 when user-declared', () => {
    const result = evaluateTrainingIntent(
      {
        habitId: HABIT_ID,
        archetypeId: 'aim_training',
        referenceDate: REFERENCE_DATE,
      },
      { selectedIntent: 'MAINTAIN', userDeclared: true }
    )

    expect(result.confidence).toBe(100)
    expect(result.evidence.userDeclared).toBe(true)
  })

  it('assigns confidence 70 when not user-declared', () => {
    const result = evaluateTrainingIntent(
      {
        habitId: HABIT_ID,
        archetypeId: 'aim_training',
        referenceDate: REFERENCE_DATE,
      },
      { selectedIntent: 'IMPROVE', userDeclared: false }
    )

    expect(result.confidence).toBe(70)
    expect(result.evidence.userDeclared).toBe(false)
  })

  it('differentiates MAINTAIN vs IMPROVE planning profiles', () => {
    const maintain = resolveIntentPlanningParameters('MAINTAIN')
    const improve = resolveIntentPlanningParameters('IMPROVE')

    expect(maintain.volumeBias).toBeLessThan(improve.volumeBias)
    expect(maintain.maxSuggestedRuns).toBe(2)
    expect(improve.scenarioPreference).toBe('weakness_aligned')
    expect(maintain.scenarioPreference).toBe('familiar')
  })

  it('returns training-intent-v1 engine version', () => {
    const result = evaluateTrainingIntent(
      {
        habitId: HABIT_ID,
        archetypeId: 'aim_training',
        referenceDate: REFERENCE_DATE,
      },
      { selectedIntent: 'WARMUP', userDeclared: true }
    )

    expect(result.engineVersion).toBe(TRAINING_INTENT_ENGINE_VERSION)
    expect(result.intent).toBe('WARMUP')
    expect(result.profile.fatigueTolerance).toBe('low')
    expect(result.profile.maxSuggestedRuns).toBe(2)
  })
})

describe('archetype adapters', () => {
  it('aim adapter defaults to IMPROVE with lower confidence on server', () => {
    const result = evaluateAimTrainingIntent({
      habitId: HABIT_ID,
      referenceDate: REFERENCE_DATE,
    })

    expect(result.archetypeId).toBe('aim_training')
    expect(result.intent).toBe('IMPROVE')
    expect(result.confidence).toBe(70)
  })

  it('learning adapter respects user-declared intent', () => {
    const result = evaluateLearningTrainingIntent({
      habitId: HABIT_ID,
      referenceDate: REFERENCE_DATE,
      selectedIntent: 'INTENSIVE',
      userDeclared: true,
    })

    expect(result.intent).toBe('INTENSIVE')
    expect(result.confidence).toBe(100)
    expect(result.profile.volumeBias).toBeGreaterThan(1)
  })

  it('water adapter defaults to MAINTAIN', () => {
    const result = evaluateWaterIntakeTrainingIntent({
      habitId: HABIT_ID,
      referenceDate: REFERENCE_DATE,
    })

    expect(result.archetypeId).toBe('water_intake')
    expect(result.intent).toBe('MAINTAIN')
    expect(result.profile.volumeBias).toBe(0.65)
  })

  it('rejects unsupported intent and falls back to archetype default', () => {
    const result = evaluateWaterIntakeTrainingIntent({
      habitId: HABIT_ID,
      referenceDate: REFERENCE_DATE,
      selectedIntent: 'WARMUP',
      userDeclared: true,
    })

    expect(result.intent).toBe('MAINTAIN')
    expect(result.confidence).toBe(70)
  })
})
