import type { ActivityArchetype } from '../types'

/** First registered archetype — reproduces the existing Aim Training PoC setup. */
export const aimTrainingArchetype: ActivityArchetype = {
  id: 'aim_training',
  name: 'Aim Training',
  description:
    'FPS aim trainer practice with scenario-based sessions, skill categories, and performance coaching.',
  tagline: 'Track flicking, tracking, switching, and movement scenarios.',
  status: 'active',
  supportedImportSources: ['kovaaks'],
  defaultMetrics: [
    { name: 'Accuracy', unit: '%', direction: 'higher_better', isPrimary: true },
    { name: 'Score', unit: 'points', direction: 'higher_better', isPrimary: true },
    { name: 'Kills', unit: 'count', direction: 'higher_better' },
    { name: 'Misses', unit: 'count', direction: 'lower_better' },
    { name: 'Targets', unit: 'count', direction: 'higher_better' },
  ],
  defaultCategories: [
    { id: 'clicking', label: 'Clicking', description: 'Flicks, precision clicks, and target acquisition.' },
    { id: 'tracking', label: 'Tracking', description: 'Smooth tracking and target following.' },
    { id: 'switching', label: 'Switching', description: 'Target switching speed and accuracy.' },
    { id: 'movement', label: 'Movement', description: 'Movement mechanics and strafing scenarios.' },
  ],
  defaultContextQuestions: [
    { id: 'sensitivity', prompt: 'In-game sensitivity setting', inputType: 'text' },
    { id: 'warmup_minutes', prompt: 'Warm-up duration before main practice (minutes)', inputType: 'number' },
    { id: 'felt_fatigued', prompt: 'Did you feel fatigued during this session?', inputType: 'boolean' },
  ],
  defaultCoachingSettings: {
    enabled: true,
    primaryMetricNames: ['Score', 'Accuracy'],
    coreCategoryIds: ['clicking', 'tracking', 'switching', 'movement'],
    graceWindowDays: 2,
    evaluationEnabled: true,
  },
  extensionPoints: {
    humanPerformanceModeling: {
      supported: true,
      profileDimensions: ['reaction_speed', 'fine_motor_control', 'sustained_attention'],
      readinessSignals: ['sleep_quality', 'caffeine_intake', 'session_fatigue'],
    },
    crossArchetypeDependencies: {
      supported: true,
      suggestedDependencies: [
        {
          archetypeId: 'running',
          relationship: 'supports',
          reason: 'Cardiovascular fitness can support sustained aim sessions.',
        },
      ],
    },
    voiceContextCapture: {
      supported: true,
      promptTemplates: [
        'How did aiming feel today?',
        'Which scenario type gave you the most trouble?',
      ],
      captureFields: ['fatigue', 'focus', 'equipment_change'],
    },
    nutritionArchitecture: {
      supported: true,
      mealTimingRelevant: true,
      hydrationLinked: true,
    },
  },
}
