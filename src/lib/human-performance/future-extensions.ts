import type { ActivityArchetypeId } from '@/lib/archetypes/types'

/**
 * Future platform interfaces — declared only, not implemented in Phase 5.1A.
 */

export type CrossArchetypeDependencySignal = {
  sourceArchetypeId: ActivityArchetypeId
  targetArchetypeId: ActivityArchetypeId
  relationship: 'supports' | 'competes' | 'requires'
  strength: 'low' | 'medium' | 'high'
  rationale: string
}

export type CrossArchetypeDependencyAnalyzer = {
  analyze(input: {
    habitArchetypeIds: ActivityArchetypeId[]
    performanceProfiles: unknown[]
  }): CrossArchetypeDependencySignal[]
}

export type NutritionSignal = {
  mealTiming: 'pre_workout' | 'post_workout' | 'fasted' | 'unknown'
  hydrationLevel: 'low' | 'adequate' | 'high' | 'unknown'
  caffeineMg: number | null
}

export type NutritionArchitectureBridge = {
  /** Link nutrition signals to performance attribution (future). */
  mapToAttributionFactors(signal: NutritionSignal): string[]
}

export type SleepArchitectureSignal = {
  durationHours: number | null
  quality: 'poor' | 'average' | 'good' | null
  bedtimeVarianceMinutes: number | null
}

export type SleepArchitectureBridge = {
  mapToAttributionFactors(signal: SleepArchitectureSignal): string[]
}

export type VoiceCoachingPrompt = {
  promptId: string
  text: string
  archetypeId: ActivityArchetypeId | 'global'
}

export type VoiceCoachingBridge = {
  generatePrompts(archetypeId: ActivityArchetypeId): VoiceCoachingPrompt[]
  /** Future: spoken coaching summaries from HumanPerformanceProfile. */
  synthesizeSummary(profile: unknown): string
}
