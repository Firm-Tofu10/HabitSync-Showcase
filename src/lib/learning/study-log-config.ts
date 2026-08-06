import type {
  CompactStructuredField,
  CompactStructuredOption,
} from '@/components/logging/compact-structured-logger.types'

import { formatLearningProgressFieldLabel } from '@/lib/archetypes/learning-progress'

import { LEARNING_TOPIC_CATEGORIES } from './constants'

export type LearningQuickSessionPreset = {
  label: string
  durationMinutes: number
}

export const LEARNING_STUDY_DURATION_MIN = 1
export const LEARNING_STUDY_DURATION_MAX = 480

/** Default duration presets for Learning study logging (presentation config). */
export const LEARNING_STUDY_DURATION_OPTIONS: readonly CompactStructuredOption[] = [
  { value: '15', label: '15' },
  { value: '30', label: '30' },
  { value: '60', label: '60' },
  { value: '90', label: '90' },
  { value: '120', label: '120' },
]

export function formatStudyDurationValidationError(): string {
  return `Enter a duration between ${LEARNING_STUDY_DURATION_MIN} and ${LEARNING_STUDY_DURATION_MAX} minutes.`
}

export function parseStudyDurationMinutes(value: unknown): number | null {
  const durationMinutes = Number(value)
  if (
    !Number.isFinite(durationMinutes) ||
    durationMinutes < LEARNING_STUDY_DURATION_MIN ||
    durationMinutes > LEARNING_STUDY_DURATION_MAX
  ) {
    return null
  }

  return durationMinutes
}

const TOPIC_CATEGORY_OPTIONS: readonly CompactStructuredOption[] =
  LEARNING_TOPIC_CATEGORIES.map((category) => ({
    value: category.id,
    label: category.label,
  }))

export const LEARNING_STUDY_LOG_DEFAULTS = {
  duration: '30',
  topicCategory: 'programming',
  difficulty: '3',
  lessonCompleted: false,
  projectWork: false,
  notes: '',
  topic: '',
  progressAmount: '',
} as const

export function resolveDefaultStudyTopic(habitName: string): string {
  return habitName.trim() || 'Study session'
}

/** One-tap session presets — duration only; topic defaults to habit name at log time. */
export function resolveLearningQuickSessionPresets(habitName: string): LearningQuickSessionPreset[] {
  const normalized = habitName.trim().toLowerCase()

  if (normalized.includes('boot.dev') || normalized === 'boot.dev') {
    return [
      { label: '30 min', durationMinutes: 30 },
      { label: '60 min', durationMinutes: 60 },
      { label: '90 min', durationMinutes: 90 },
    ]
  }

  if (
    normalized.includes('habitsync') ||
    normalized.includes('traderforge') ||
    normalized.includes('keypass')
  ) {
    return [
      { label: '45 min', durationMinutes: 45 },
      { label: '90 min', durationMinutes: 90 },
      { label: '120 min', durationMinutes: 120 },
    ]
  }

  return [
    { label: '30 min', durationMinutes: 30 },
    { label: '45 min', durationMinutes: 45 },
    { label: '60 min', durationMinutes: 60 },
  ]
}

const BASE_LEARNING_STUDY_LOG_PRIMARY_FIELDS: readonly CompactStructuredField[] = [
  {
    id: 'duration',
    type: 'duration',
    label: 'Duration',
    options: LEARNING_STUDY_DURATION_OPTIONS,
    min: LEARNING_STUDY_DURATION_MIN,
    max: LEARNING_STUDY_DURATION_MAX,
    required: true,
  },
  {
    id: 'topic',
    type: 'text',
    label: 'Topic (optional)',
    placeholder: 'Defaults to habit name when empty',
    required: false,
  },
]

/** Primary Level 2 fields — optionally includes habit-specific progress amount. */
export function buildLearningStudyLogPrimaryFields(
  recommendedProgressUnit?: string | null
): readonly CompactStructuredField[] {
  if (!recommendedProgressUnit?.trim()) {
    return BASE_LEARNING_STUDY_LOG_PRIMARY_FIELDS
  }

  const progressField: CompactStructuredField = {
    id: 'progressAmount',
    type: 'number',
    label: formatLearningProgressFieldLabel(recommendedProgressUnit),
    min: 1,
    max: 9999,
    placeholder: '0',
  }

  return [
    BASE_LEARNING_STUDY_LOG_PRIMARY_FIELDS[0],
    progressField,
    ...BASE_LEARNING_STUDY_LOG_PRIMARY_FIELDS.slice(1),
  ]
}

/** Default primary fields without a configured progress unit. */
export const LEARNING_STUDY_LOG_PRIMARY_FIELDS = buildLearningStudyLogPrimaryFields()

/** Advanced fields — progressive disclosure. */
export const LEARNING_STUDY_LOG_ADVANCED_FIELDS: readonly CompactStructuredField[] = [
  {
    id: 'topicCategory',
    type: 'select',
    label: 'Category',
    options: TOPIC_CATEGORY_OPTIONS,
  },
  {
    id: 'difficulty',
    type: 'number',
    label: 'Difficulty (1–5)',
    min: 1,
    max: 5,
  },
  {
    id: 'lessonCompleted',
    type: 'checkbox',
    label: 'Lesson completed',
  },
  {
    id: 'projectWork',
    type: 'checkbox',
    label: 'Project work',
  },
  {
    id: 'notes',
    type: 'textarea',
    label: 'Notes (optional)',
    placeholder: 'Key takeaways or blockers',
  },
]
