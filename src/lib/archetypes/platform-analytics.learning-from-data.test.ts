import { describe, expect, it } from 'vitest'

import { buildLearningHabitPlatformSummaryFromData } from './platform-analytics'

describe('buildLearningHabitPlatformSummaryFromData', () => {
  it('builds a contract-complete learning platform summary from in-memory data', () => {
    const summary = buildLearningHabitPlatformSummaryFromData({
      habit: {
        id: 'learning-habit-1',
        user_id: 'user-1',
        name: 'Study',
        category: 'Learning',
        created_at: '2026-01-01T00:00:00.000Z',
        activity_archetype_id: 'learning',
        configuration: null,
      },
      sessions: [
        {
          id: '1',
          habitId: 'learning-habit-1',
          date: '2026-06-08',
          durationMinutes: 45,
          topic: 'Python',
          lessonCompleted: true,
          projectWork: false,
          difficulty: 3,
          notes: null,
          createdAt: null,
        },
        {
          id: '2',
          habitId: 'learning-habit-1',
          date: '2026-06-09',
          durationMinutes: 60,
          topic: 'Algorithms',
          lessonCompleted: true,
          projectWork: true,
          difficulty: 4,
          notes: null,
          createdAt: null,
        },
      ],
      metrics: [],
      referenceDate: '2026-06-10',
    })

    expect(summary.archetypeId).toBe('learning')
    expect(summary.habitId).toBe('learning-habit-1')
    expect(summary.habitConsistency.engineVersion).toBe('consistency-v1')
    expect(summary.habitHealth.engineVersion).toBe('health-v2')
    expect(summary.habitPerformance.engineVersion).toBe('performance-v1')
    expect(summary.habitSkill.engineVersion).toBe('skill-v1')
    expect(summary.habitReadiness.engineVersion).toBe('readiness-v1')
    expect(summary.habitCoaching.engineVersion).toBe('coaching-v1')
    expect(summary.coaching.archetypeId).toBe('learning')
    expect(summary.activitySummary.archetypeId).toBe('learning')
  })
})
