import type { ActivityArchetype } from '../types'

const previewExtensions = {
  humanPerformanceModeling: { supported: false },
  crossArchetypeDependencies: { supported: true },
  voiceContextCapture: { supported: false },
  nutritionArchitecture: { supported: false },
} as const

/** Placeholder archetypes for habit creation — analytics not implemented yet. */
export const runningArchetype: ActivityArchetype = {
  id: 'running',
  name: 'Running',
  description: 'Distance, pace, and endurance running practice.',
  tagline: 'Track runs, pace, and weekly mileage.',
  status: 'preview',
  defaultMetrics: [
    { name: 'Distance', unit: 'km', direction: 'higher_better', isPrimary: true },
    { name: 'Pace', unit: 'min/km', direction: 'lower_better', isPrimary: true },
    { name: 'Duration', unit: 'minutes', direction: 'higher_better' },
    { name: 'Heart Rate', unit: 'bpm', direction: 'lower_better' },
  ],
  defaultCategories: [
    { id: 'easy', label: 'Easy Run' },
    { id: 'tempo', label: 'Tempo' },
    { id: 'interval', label: 'Interval' },
    { id: 'long', label: 'Long Run' },
  ],
  defaultContextQuestions: [
    { id: 'surface', prompt: 'Surface type (road, trail, track)', inputType: 'text' },
    { id: 'weather', prompt: 'Weather conditions', inputType: 'text' },
  ],
  defaultCoachingSettings: {
    enabled: false,
    primaryMetricNames: ['Distance', 'Pace'],
    coreCategoryIds: ['easy', 'tempo', 'interval', 'long'],
  },
  extensionPoints: previewExtensions,
}

export const weightliftingArchetype: ActivityArchetype = {
  id: 'weightlifting',
  name: 'Weightlifting',
  description: 'Strength training sessions with sets, reps, and load progression.',
  tagline: 'Log lifts, volume, and progression.',
  status: 'preview',
  defaultMetrics: [
    { name: 'Weight', unit: 'kg', direction: 'higher_better', isPrimary: true },
    { name: 'Reps', unit: 'count', direction: 'higher_better', isPrimary: true },
    { name: 'Sets', unit: 'count', direction: 'higher_better' },
    { name: 'RPE', unit: 'scale', direction: 'lower_better' },
  ],
  defaultCategories: [
    { id: 'push', label: 'Push' },
    { id: 'pull', label: 'Pull' },
    { id: 'legs', label: 'Legs' },
    { id: 'accessory', label: 'Accessory' },
  ],
  defaultContextQuestions: [
    { id: 'program_day', prompt: 'Program day or split', inputType: 'text' },
    { id: 'sleep_hours', prompt: 'Hours of sleep last night', inputType: 'number' },
  ],
  defaultCoachingSettings: {
    enabled: false,
    primaryMetricNames: ['Weight', 'Reps'],
    coreCategoryIds: ['push', 'pull', 'legs'],
  },
  extensionPoints: previewExtensions,
}

export const readingArchetype: ActivityArchetype = {
  id: 'reading',
  name: 'Reading',
  description: 'Reading habit with pages, time, and comprehension tracking.',
  tagline: 'Build a consistent reading practice.',
  status: 'preview',
  defaultMetrics: [
    { name: 'Pages', unit: 'pages', direction: 'higher_better', isPrimary: true },
    { name: 'Duration', unit: 'minutes', direction: 'higher_better', isPrimary: true },
    { name: 'Comprehension', unit: '%', direction: 'higher_better' },
  ],
  defaultCategories: [
    { id: 'fiction', label: 'Fiction' },
    { id: 'nonfiction', label: 'Non-fiction' },
    { id: 'technical', label: 'Technical' },
  ],
  defaultContextQuestions: [
    { id: 'book_title', prompt: 'Book or material title', inputType: 'text', required: true },
    { id: 'focus_level', prompt: 'Focus level (1-10)', inputType: 'scale' },
  ],
  defaultCoachingSettings: {
    enabled: false,
    primaryMetricNames: ['Pages', 'Duration'],
    coreCategoryIds: ['fiction', 'nonfiction', 'technical'],
  },
  extensionPoints: previewExtensions,
}

export const customArchetype: ActivityArchetype = {
  id: 'custom',
  name: 'Custom',
  description: 'Define your own metrics and categories from scratch.',
  tagline: 'Build a habit tailored to your workflow.',
  status: 'active',
  defaultMetrics: [
    { name: 'Progress', unit: 'points', direction: 'higher_better', isPrimary: true },
  ],
  defaultCategories: [{ id: 'general', label: 'General' }],
  defaultContextQuestions: [
    { id: 'notes', prompt: 'Session notes', inputType: 'text' },
  ],
  defaultCoachingSettings: {
    enabled: false,
    primaryMetricNames: ['Progress'],
    coreCategoryIds: ['general'],
  },
  extensionPoints: previewExtensions,
}
