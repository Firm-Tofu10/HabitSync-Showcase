import type { ActivityArchetype } from '../types'

/** First fully functional lifestyle archetype — daily hydration without sessions. */
export const waterIntakeArchetype: ActivityArchetype = {
  id: 'water_intake',
  name: 'Water Intake',
  description:
    'Daily hydration tracking with goal progress, consistency coaching, and streak motivation.',
  tagline: 'Hit your daily water target with simple logging.',
  status: 'active',
  defaultMetrics: [
    {
      name: 'Water Intake (oz)',
      unit: 'oz',
      direction: 'higher_better',
      isPrimary: true,
    },
    {
      name: 'Daily Goal (oz)',
      unit: 'oz',
      direction: 'higher_better',
      target: 64,
      isPrimary: true,
    },
    {
      name: 'Goal Completion %',
      unit: '%',
      direction: 'higher_better',
    },
    {
      name: 'Daily Streak',
      unit: 'days',
      direction: 'higher_better',
    },
  ],
  defaultCategories: [
    {
      id: 'hydration',
      label: 'Hydration',
      description: 'Daily intake volume and goal progress.',
    },
    {
      id: 'consistency',
      label: 'Consistency',
      description: 'Streaks and weekly goal adherence.',
    },
  ],
  defaultContextQuestions: [
    { id: 'felt_hydrated', prompt: 'Felt adequately hydrated today?', inputType: 'boolean' },
    { id: 'exercise_today', prompt: 'Exercise today (minutes)', inputType: 'number' },
  ],
  defaultCoachingSettings: {
    enabled: true,
    primaryMetricNames: ['Water Intake (oz)', 'Daily Goal (oz)'],
    coreCategoryIds: ['hydration', 'consistency'],
    graceWindowDays: 1,
    evaluationEnabled: true,
  },
  extensionPoints: {
    humanPerformanceModeling: {
      supported: true,
      profileDimensions: ['hydration_status'],
      readinessSignals: ['daily_intake', 'streak_length'],
    },
    crossArchetypeDependencies: {
      supported: true,
      suggestedDependencies: [
        {
          archetypeId: 'running',
          relationship: 'supports',
          reason: 'Hydration supports endurance activities.',
        },
        {
          archetypeId: 'aim_training',
          relationship: 'supports',
          reason: 'Hydration supports sustained focus during practice.',
        },
      ],
    },
    nutritionArchitecture: {
      supported: true,
      hydrationLinked: true,
    },
  },
}
