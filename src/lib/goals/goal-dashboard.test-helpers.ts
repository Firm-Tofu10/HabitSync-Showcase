import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import { withSharedHabitPresentation } from '@/lib/archetypes/shared-habit-presentation'

export function makeSummary(overrides: Partial<HabitPlatformSummary> = {}): HabitPlatformSummary {
  return withSharedHabitPresentation({
    habitId: 'habit-1',
    habitName: 'Programming',
    archetypeId: 'learning',
    archetypeName: 'Learning',
    habitHealth: {
      habitId: 'habit-1',
      archetypeId: 'learning',
      referenceDate: '2026-07-10',
      healthScore: 82,
      healthState: 'STABLE',
      stability: 0.8,
      trend: { direction: 'stable', delta30d: 0, descriptionKey: 'stable' },
      confidence: 72,
      confidenceLevel: 'moderate',
      riskIndicators: [],
      evidence: {
        evaluatedAt: '2026-07-10',
        components: [],
        inputsSummary: { daysSinceLastPerformed: 1, recoveryPhase: 'stable' },
      },
      engineVersion: 'health-v2',
    },
    habitConsistency: {
      currentStreak: 0,
      attendanceRate30d: 0.8,
    } as HabitPlatformSummary['habitConsistency'],
    habitPerformance: {} as HabitPlatformSummary['habitPerformance'],
    habitSkill: {} as HabitPlatformSummary['habitSkill'],
    trainingIntent: {} as HabitPlatformSummary['trainingIntent'],
    habitReadiness: {
      readinessScore: 70,
      readinessState: 'READY',
    } as HabitPlatformSummary['habitReadiness'],
    habitCoaching: {} as HabitPlatformSummary['habitCoaching'],
    health: {
      overallScore: 82,
      consistency: 80,
      momentum: 75,
      followThrough: 70,
      volume: 65,
      recovery: 60,
    },
    coaching: {
      archetypeId: 'learning',
      primarySummary: 'Keep going',
      stateLabel: 'Healthy',
      win: 'win',
      concern: 'concern',
      focus: 'focus',
      wins: [],
      concerns: [],
    },
    currentFormLabel: 'Stable',
    currentFormDescription: 'Stable',
    activitySummary: {
      archetypeId: 'learning',
      title: 'Learning',
      metrics: [],
      weekCount: 3,
      monthCount: 8,
      currentStreak: 2,
      longestStreak: 5,
    },
    ...overrides,
  })
}
