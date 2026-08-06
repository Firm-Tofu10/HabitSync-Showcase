import { evaluateTrainingIntent } from '../evaluate'
import type { TrainingIntent, TrainingIntentResult } from '../types'
import { resolveArchetypeIntent } from './resolve-intent'

export type LearningTrainingIntentAdapterInput = {
  habitId: string
  referenceDate: string
  selectedIntent?: TrainingIntent
  userDeclared?: boolean
}

export function evaluateLearningTrainingIntent(
  input: LearningTrainingIntentAdapterInput
): TrainingIntentResult {
  const { selectedIntent, userDeclared } = resolveArchetypeIntent({
    archetypeId: 'learning',
    selectedIntent: input.selectedIntent,
    userDeclared: input.userDeclared,
  })

  return evaluateTrainingIntent(
    {
      habitId: input.habitId,
      archetypeId: 'learning',
      referenceDate: input.referenceDate,
    },
    { selectedIntent, userDeclared }
  )
}
