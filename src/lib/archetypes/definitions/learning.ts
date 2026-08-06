import type { ActivityArchetype } from '../types'

/** Third fully functional archetype — knowledge work and skill development. */
export const learningArchetype: ActivityArchetype = {
  id: 'learning',
  name: 'Learning',
  description: 'Track study sessions, lessons, projects, retention, and skill development.',
  tagline:
    'Software engineering, cybersecurity, projects, Boot.dev, certifications, and continuous technical learning.',
  status: 'active',
  defaultMetrics: [
    {
      name: 'Study Time (minutes)',
      unit: 'min',
      direction: 'higher_better',
      isPrimary: true,
    },
    {
      name: 'Lessons Completed',
      unit: 'count',
      direction: 'higher_better',
      isPrimary: true,
    },
    {
      name: 'Projects Completed',
      unit: 'count',
      direction: 'higher_better',
    },
    {
      name: 'Quiz Score',
      unit: '%',
      direction: 'higher_better',
    },
    {
      name: 'Retention Score',
      unit: '%',
      direction: 'higher_better',
    },
  ],
  defaultCategories: [
    { id: 'programming', label: 'Programming', description: 'Languages, syntax, and core CS concepts.' },
    { id: 'cybersecurity', label: 'Cybersecurity', description: 'Security fundamentals and hardening.' },
    { id: 'databases', label: 'Databases', description: 'SQL, data modeling, and persistence.' },
    { id: 'algorithms', label: 'Algorithms', description: 'Data structures and problem solving.' },
    { id: 'web_development', label: 'Web Development', description: 'APIs, front-end, and full-stack work.' },
    { id: 'projects', label: 'Projects', description: 'Applied builds and portfolio work.' },
  ],
  defaultContextQuestions: [
    { id: 'topic', prompt: 'Topic studied', inputType: 'text', required: true },
    { id: 'difficulty', prompt: 'Difficulty (1-5)', inputType: 'scale' },
    { id: 'lesson_completed', prompt: 'Lesson completed?', inputType: 'boolean' },
    { id: 'project_work', prompt: 'Project work?', inputType: 'boolean' },
  ],
  defaultCoachingSettings: {
    enabled: true,
    primaryMetricNames: ['Study Time (minutes)', 'Lessons Completed'],
    coreCategoryIds: ['programming', 'cybersecurity', 'algorithms', 'projects'],
    graceWindowDays: 2,
    evaluationEnabled: true,
  },
  extensionPoints: {
    humanPerformanceModeling: {
      supported: true,
      profileDimensions: ['study_consistency', 'cognitive_load'],
      readinessSignals: ['recent_study_volume', 'topic_balance'],
    },
    crossArchetypeDependencies: {
      supported: true,
      suggestedDependencies: [
        {
          archetypeId: 'aim_training',
          relationship: 'supports',
          reason: 'Cognitive endurance supports sustained focus during aim practice.',
        },
      ],
    },
    voiceContextCapture: {
      supported: true,
      captureFields: ['study_notes', 'difficulty_reflection'],
    },
  },
}
