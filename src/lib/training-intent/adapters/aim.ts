import { evaluateTrainingIntent } from '../evaluate'
import type { TrainingIntent, TrainingIntentResult } from '../types'
import { resolveArchetypeIntent } from './resolve-intent'

export type AimTrainingIntentAdapterInput = {
  habitId: string
  referenceDate: string
  selectedIntent?: TrainingIntent
  userDeclared?: boolean
}

export function evaluateAimTrainingIntent(
  input: AimTrainingIntentAdapterInput
): TrainingIntentResult {
  const { selectedIntent, userDeclared } = resolveArchetypeIntent({
    archetypeId: 'aim_training',
    selectedIntent: input.selectedIntent,
    userDeclared: input.userDeclared,
  })

  return evaluateTrainingIntent(
    {
      habitId: input.habitId,
      archetypeId: 'aim_training',
      referenceDate: input.referenceDate,
    },
    { selectedIntent, userDeclared }
  )
}
