import { describe, expect, it } from 'vitest'

import type { LogDisplayRecord } from '@/lib/analytics/types'
import { buildConsistencyProfile } from '@/lib/human-performance/consistency-analytics'

import { buildActivitySummary } from './build-activity-summary'
import {
  resolveCanonicalOrActiveStreak,
} from './canonical-streak'
import {
  filterHabitsForPlatformDashboard,
  supportsPlatformDashboard,
} from './dashboard-eligibility'
import { presentHealthStatus } from './health-presentation'
import {
  computeLongestConsecutiveDayStreak,
  computeLongestStreakFromLogs,
} from './streak-utils'
import {
  translateAimTrainingActivitySummary,
  translateLearningActivitySummary,
  translateWaterIntakeActivitySummary,
} from './summary-translators'

function log(date: string): LogDisplayRecord {
  return {
    logId: `log-${date}`,
    date,
    sessionTimestamp: `${date}T12:00:00.000Z`,
    scenarioId: 's1',
    scenarioName: 'Scenario',
    source: 'kovaaks',
    isImported: true,
    score: 100,
    accuracy: 90,
    kills: 10,
    misses: 1,
  }
}

describe('supportsPlatformDashboard', () => {
  it('includes active archetypes with platform summaries', () => {
    expect(supportsPlatformDashboard('aim_training')).toBe(true)
    expect(supportsPlatformDashboard('water_intake')).toBe(true)
    expect(supportsPlatformDashboard('learning')).toBe(true)
  })

  it('excludes preview placeholder archetypes', () => {
    expect(supportsPlatformDashboard('running')).toBe(false)
    expect(supportsPlatformDashboard('reading')).toBe(false)
    expect(supportsPlatformDashboard('weightlifting')).toBe(false)
  })

  it('includes custom archetype with checkoff platform summary', () => {
    expect(supportsPlatformDashboard('custom')).toBe(true)
  })

  it('includes legacy aim training habits with null or empty archetype id', () => {
    expect(supportsPlatformDashboard(null)).toBe(true)
    expect(supportsPlatformDashboard(undefined)).toBe(true)
    expect(supportsPlatformDashboard('')).toBe(true)
  })

  it('filters habits without hardcoded names', () => {
    const habits = [
      { id: '1', name: 'RuppeCool', activity_archetype_id: 'running' },
      { id: '2', name: 'SleepyHugTime', activity_archetype_id: 'reading' },
      { id: '3', name: 'Kovaaks', activity_archetype_id: 'aim_training' },
      { id: '4', name: 'Legacy Aim', activity_archetype_id: null },
    ]

    const filtered = filterHabitsForPlatformDashboard(habits)
    expect(filtered).toHaveLength(2)
    expect(filtered.map((h) => h.name)).toEqual(['Kovaaks', 'Legacy Aim'])
  })
})

describe('presentHealthStatus', () => {
  it('maps form statuses to Current Form v2 labels and descriptions', () => {
    expect(presentHealthStatus('RECOVERING').label).toBe('Off Pace')
    expect(presentHealthStatus('RECOVERING').description).toBe(
      'Slightly below your normal performance trend.'
    )
    expect(presentHealthStatus('STABLE').label).toBe('Expected')
    expect(presentHealthStatus('STABLE').description).toBe(
      'Performing within your normal range.'
    )
    expect(presentHealthStatus('BELOW_BASELINE').description).toBe(
      'Performance below your recent peak — not a Health or Consistency failure.'
    )
    expect(presentHealthStatus('Declining').description).toBe(
      'Recent performance decreasing.'
    )
  })
})

describe('computeLongestConsecutiveDayStreak', () => {
  it('finds longest consecutive run in sorted dates', () => {
    expect(
      computeLongestConsecutiveDayStreak([
        '2026-06-01',
        '2026-06-02',
        '2026-06-03',
        '2026-06-10',
        '2026-06-11',
      ])
    ).toBe(3)
  })
})

describe('translateAimTrainingActivitySummary', () => {
  it('exposes week, month, and streak metrics', () => {
    const logs = [
      log('2026-06-01'),
      log('2026-06-02'),
      log('2026-06-03'),
      log('2026-06-04'),
    ]
    const profile = buildConsistencyProfile({
      logs,
      referenceDate: '2026-06-04',
    })

    const summary = translateAimTrainingActivitySummary({ consistencyProfile: profile, logs })

    expect(summary.title).toBe('Activity & Consistency')
    expect(summary.subtitle).toBe('Attendance & frequency — not skill performance')
    expect(summary.weekCount).toBe(profile.trainingDaysThisWeek)
    expect(summary.monthCount).toBe(profile.trainingDaysThisMonth)
    expect(summary.currentStreak).toBe(profile.currentStreak)
    expect(summary.longestStreak).toBe(computeLongestStreakFromLogs(logs))
    expect(summary.metrics.some((m) => m.label === 'This week')).toBe(true)
    expect(summary.metrics.some((m) => m.label === 'This month')).toBe(true)
    expect(summary.metrics.find((m) => m.label === 'This week')?.group).toBe('activity')
    expect(summary.metrics.find((m) => m.label === 'Current streak')?.group).toBe(
      'consistency'
    )
  })

  it('uses canonical opportunity streak when consistencyStreak is present', () => {
    const logs = [log('2026-06-04')]
    const profile = buildConsistencyProfile({ logs, referenceDate: '2026-06-04' })

    const summary = translateAimTrainingActivitySummary({
      consistencyProfile: profile,
      logs,
      consistencyStreak: {
        frequency: 'weekly',
        targetCount: 5,
        currentStreak: 3,
        longestStreak: 5,
        currentWindowSatisfied: true,
        currentWindowProgressCount: 5,
        vacationWindowsExcluded: 0,
      },
    })

    expect(summary.currentStreak).toBe(3)
    expect(summary.metrics.find((m) => m.label === 'Current streak')?.value).toBe('3 weeks')
  })
})

describe('translateWaterIntakeActivitySummary', () => {
  it('documents longest streak as unavailable', () => {
    const summary = translateWaterIntakeActivitySummary({
      coaching: {
        state: 'ON_TRACK',
        stateLabel: 'On Track',
        summary: 'Steady.',
        insights: [],
        todayIntakeOz: 48,
        dailyGoalOz: 64,
        goalCompletionPercent: 75,
        currentStreak: 3,
        loggingStreak: 5,
      },
      dailyGoalOz: 64,
    })

    expect(summary.longestStreak).toBeNull()
    expect(summary.currentStreak).toBe(5)
  })

  it('uses goal-met opportunity streak when a canonical consistencyStreak is present', () => {
    const summary = translateWaterIntakeActivitySummary({
      coaching: {
        state: 'ON_TRACK',
        stateLabel: 'On Track',
        summary: 'Steady.',
        insights: [],
        todayIntakeOz: 64,
        dailyGoalOz: 64,
        goalCompletionPercent: 100,
        currentStreak: 2,
        loggingStreak: 5,
      },
      dailyGoalOz: 64,
      consistencyStreak: {
        frequency: 'daily',
        targetCount: 1,
        currentStreak: 4,
        longestStreak: 7,
        currentWindowSatisfied: true,
        currentWindowProgressCount: 1,
        vacationWindowsExcluded: 0,
      },
    })

    expect(summary.currentStreak).toBe(4)
    expect(summary.metrics.find((m) => m.label === 'Current streak')?.value).toBe('4 days')
  })
})

describe('translateLearningActivitySummary', () => {
  it('builds lesson-based activity summary metrics', () => {
    const summary = translateLearningActivitySummary({
      evaluation: {
        weeklyStudyMinutes: 180,
        consistencyScore: 75,
        completionRate: 60,
        followThroughScore: 70,
        projectsCompleted: 1,
        effectivenessScore: 72,
        formula: 'test',
      },
      studyDayStreak: 2,
      referenceDate: '2026-06-10',
      weeklyStudyGoalMinutes: 120,
      sessions: [
        {
          logId: '1',
          date: '2026-06-10',
          durationMinutes: 40,
          topic: 'Python',
          lessonCompleted: true,
          projectWork: false,
        },
        {
          logId: '2',
          date: '2026-06-09',
          durationMinutes: 35,
          topic: 'Python',
          lessonCompleted: true,
          projectWork: false,
        },
        {
          logId: '3',
          date: '2026-06-01',
          durationMinutes: 30,
          topic: 'Python',
          lessonCompleted: true,
          projectWork: false,
        },
      ],
    })

    expect(summary.title).toBe('Learning Activity')
    expect(summary.weekCount).toBeGreaterThanOrEqual(2)
    expect(summary.monthCount).toBe(3)
    expect(summary.longestStreak).toBe(2)
    expect(summary.currentStreak).toBe(2)
    expect(summary.metrics.some((m) => m.label === 'Lessons today')).toBe(true)
    expect(summary.metrics.some((m) => m.label === 'This week')).toBe(true)
    expect(summary.metrics.some((m) => m.label === 'This month')).toBe(true)
    expect(summary.metrics.some((m) => m.label === 'Goal progress')).toBe(true)
    expect(summary.metrics.find((m) => m.label === 'Goal progress')?.value).toBe('150%')
  })

  it('falls back to studyDayStreak when consistencyStreak is unavailable', () => {
    const summary = translateLearningActivitySummary({
      evaluation: {
        weeklyStudyMinutes: 60,
        consistencyScore: 50,
        completionRate: 40,
        followThroughScore: 40,
        projectsCompleted: 0,
        effectivenessScore: 45,
        formula: 'test',
      },
      studyDayStreak: 7,
      referenceDate: '2026-06-10',
      weeklyStudyGoalMinutes: 120,
      sessions: [],
      consistencyStreak: undefined,
    })

    expect(summary.currentStreak).toBe(7)
    expect(summary.metrics.find((m) => m.label === 'Current streak')?.value).toBe('7 days')
  })

  it('uses canonical weekly streak for learning Current streak when present', () => {
    const summary = translateLearningActivitySummary({
      evaluation: {
        weeklyStudyMinutes: 180,
        consistencyScore: 80,
        completionRate: 70,
        followThroughScore: 70,
        projectsCompleted: 1,
        effectivenessScore: 75,
        formula: 'test',
      },
      studyDayStreak: 2,
      referenceDate: '2026-06-10',
      weeklyStudyGoalMinutes: 120,
      sessions: [],
      consistencyStreak: {
        frequency: 'weekly',
        targetCount: 3,
        currentStreak: 5,
        longestStreak: 8,
        currentWindowSatisfied: true,
        currentWindowProgressCount: 3,
        vacationWindowsExcluded: 1,
      },
    })

    expect(summary.currentStreak).toBe(5)
    expect(summary.metrics.find((m) => m.label === 'Current streak')?.value).toBe('5 weeks')
  })
})

describe('canonical streak helpers', () => {
  it('resolveCanonicalOrActiveStreak prefers consistencyStreak when present', () => {
    expect(
      resolveCanonicalOrActiveStreak({
        consistencyStreak: {
          frequency: 'weekly',
          targetCount: 3,
          currentStreak: 4,
          longestStreak: 6,
          currentWindowSatisfied: true,
          currentWindowProgressCount: 3,
          vacationWindowsExcluded: 0,
        },
        activeStreak: 1,
      })
    ).toBe(4)
  })

  it('resolveCanonicalOrActiveStreak returns Active Streak when no canonical streak', () => {
    expect(
      resolveCanonicalOrActiveStreak({
        consistencyStreak: undefined,
        activeStreak: 9,
      })
    ).toBe(9)
  })
})

describe('buildActivitySummary', () => {
  it('routes aim training input through translator', () => {
    const logs = [log('2026-06-04')]
    const profile = buildConsistencyProfile({ logs, referenceDate: '2026-06-04' })

    const summary = buildActivitySummary({
      archetypeId: 'aim_training',
      consistencyProfile: profile,
      logs,
    })

    expect(summary.archetypeId).toBe('aim_training')
    expect(summary.metrics.length).toBeGreaterThanOrEqual(2)
  })

  it('lets consistencyStreak become primary Current streak in aim builder', () => {
    const logs = [log('2026-06-04')]
    const profile = buildConsistencyProfile({ logs, referenceDate: '2026-06-04' })

    const summary = buildActivitySummary({
      archetypeId: 'aim_training',
      consistencyProfile: profile,
      logs,
      consistencyStreak: {
        frequency: 'weekly',
        targetCount: 5,
        currentStreak: 2,
        longestStreak: 4,
        currentWindowSatisfied: false,
        currentWindowProgressCount: 2,
        vacationWindowsExcluded: 0,
      },
    })

    expect(summary.currentStreak).toBe(2)
    expect(summary.metrics.find((m) => m.label === 'Current streak')?.value).toBe('2 weeks')
  })
})
