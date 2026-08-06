import { evaluateTrainingIntent } from '../evaluate'
import type { TrainingIntent, TrainingIntentResult } from '../types'
import { resolveArchetypeIntent } from './resolve-intent'

export type WaterTrainingIntentAdapterInput = {
  habitId: string
  referenceDate: string
  selectedIntent?: TrainingIntent
  userDeclared?: boolean
}

export function evaluateWaterIntakeTrainingIntent(
  input: WaterTrainingIntentAdapterInput
): TrainingIntentResult {
  const { selectedIntent, userDeclared } = resolveArchetypeIntent({
    archetypeId: 'water_intake',
    selectedIntent: input.selectedIntent,
    userDeclared: input.userDeclared,
  })

  return evaluateTrainingIntent(
    {
      habitId: input.habitId,
      archetypeId: 'water_intake',
      referenceDate: input.referenceDate,
    },
    { selectedIntent, userDeclared }
  )
}
