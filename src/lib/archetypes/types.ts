import type { MetricDirection } from '@/lib/analytics/types'

/** Stable identifiers for registered activity archetypes. */
export type ActivityArchetypeId =
  | 'aim_training'
  | 'running'
  | 'weightlifting'
  | 'reading'
  | 'learning'
  | 'water_intake'
  | 'sleep'
  | 'custom'

export type ArchetypeMetricDefinition = {
  name: string
  unit: string
  direction: MetricDirection
  baseline?: number | null
  target?: number | null
  /** Used by analytics/coaching layers to pick primary signals. */
  isPrimary?: boolean
}

export type ArchetypeCategoryDefinition = {
  id: string
  label: string
  description?: string
}

export type ArchetypeContextQuestionInputType =
  | 'text'
  | 'number'
  | 'boolean'
  | 'scale'
  | 'duration'
  | 'select'

export type ArchetypeContextQuestion = {
  id: string
  prompt: string
  inputType: ArchetypeContextQuestionInputType
  required?: boolean
  options?: string[]
}

export type ArchetypeCoachingSettings = {
  enabled: boolean
  primaryMetricNames: string[]
  coreCategoryIds: string[]
  graceWindowDays?: number
  evaluationEnabled?: boolean
}

/**
 * Extension points for future platform phases.
 * Declared on archetypes; not implemented in Phase 5.1.
 */
export type HumanPerformanceModelingExtension = {
  supported: boolean
  profileDimensions?: string[]
  readinessSignals?: string[]
}

export type CrossArchetypeDependencyExtension = {
  supported: boolean
  suggestedDependencies?: Array<{
    archetypeId: ActivityArchetypeId
    relationship: 'supports' | 'competes' | 'requires'
    reason: string
  }>
}

export type VoiceContextCaptureExtension = {
  supported: boolean
  promptTemplates?: string[]
  captureFields?: string[]
}

export type NutritionArchitectureExtension = {
  supported: boolean
  mealTimingRelevant?: boolean
  hydrationLinked?: boolean
}

export type ArchetypeExtensionPoints = {
  humanPerformanceModeling?: HumanPerformanceModelingExtension
  crossArchetypeDependencies?: CrossArchetypeDependencyExtension
  voiceContextCapture?: VoiceContextCaptureExtension
  nutritionArchitecture?: NutritionArchitectureExtension
}

/** Canonical archetype definition used by the registry. */
export type ActivityArchetype = {
  id: ActivityArchetypeId
  name: string
  description: string
  tagline: string
  defaultMetrics: ArchetypeMetricDefinition[]
  defaultCategories: ArchetypeCategoryDefinition[]
  defaultContextQuestions: ArchetypeContextQuestion[]
  defaultCoachingSettings: ArchetypeCoachingSettings
  extensionPoints: ArchetypeExtensionPoints
  /** Import adapter keys this archetype can use (e.g. kovaaks for aim training). */
  supportedImportSources?: string[]
  status: 'active' | 'preview' | 'planned'
}

/** Persisted per-habit configuration, independent from analytics engines. */
export type ArchetypeConfiguration = {
  archetypeId: ActivityArchetypeId
  metrics: ArchetypeMetricDefinition[]
  categories: ArchetypeCategoryDefinition[]
  contextQuestions: ArchetypeContextQuestion[]
  coachingSettings: ArchetypeCoachingSettings
  customizations: {
    metricsModified: boolean
    categoriesModified: boolean
    contextQuestionsModified: boolean
  }
}

export type ArchetypeConfigurationOverrides = {
  metrics?: ArchetypeMetricDefinition[]
  categories?: ArchetypeCategoryDefinition[]
  contextQuestions?: ArchetypeContextQuestion[]
  coachingSettings?: Partial<ArchetypeCoachingSettings>
}
