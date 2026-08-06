import type { ActivityArchetype } from '../types'

/** Lightweight quantitative sleep logger — hours matter, precision does not. */
export const sleepArchetype: ActivityArchetype = {
  id: 'sleep',
  name: 'Sleep',
  description:
    'Nightly sleep duration with simple hour logging, consistency tracking, and future recovery analytics.',
  tagline: 'Log how long you slept — keep the routine, not the spreadsheet.',
  status: 'active',
  defaultMetrics: [
    {
      name: 'Sleep Duration (hours)',
      unit: 'hours',
      direction: 'higher_better',
      isPrimary: true,
    },
    {
      name: 'Nightly Goal (hours)',
      unit: 'hours',
      direction: 'higher_better',
      target: 8,
      isPrimary: true,
    },
  ],
  defaultCategories: [
    {
      id: 'duration',
      label: 'Duration',
      description: 'Hours slept per night.',
    },
    {
      id: 'consistency',
      label: 'Consistency',
      description: 'Regular logging and routine preservation.',
    },
  ],
  defaultContextQuestions: [
    { id: 'felt_rested', prompt: 'Felt rested on waking?', inputType: 'boolean' },
  ],
  defaultCoachingSettings: {
    enabled: false,
    primaryMetricNames: ['Sleep Duration (hours)'],
    coreCategoryIds: ['duration', 'consistency'],
    graceWindowDays: 1,
    evaluationEnabled: false,
  },
  extensionPoints: {
    humanPerformanceModeling: {
      supported: true,
      profileDimensions: ['sleep_duration', 'sleep_consistency'],
      readinessSignals: ['average_sleep_hours', 'logging_streak'],
    },
    crossArchetypeDependencies: {
      supported: true,
      suggestedDependencies: [
        {
          archetypeId: 'aim_training',
          relationship: 'supports',
          reason: 'Sleep supports focus and reaction consistency.',
        },
      ],
    },
  },
}
