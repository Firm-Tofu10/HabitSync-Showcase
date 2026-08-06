import { describe, expect, it } from 'vitest'

import { buildLogDisplayRecord } from '@/lib/analytics/test-fixtures'
import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import { PRESENTATION_TERMINOLOGY } from '@/lib/presentation/terminology'

import { presentCheckoffHabitDayLogging } from './checkoff-habit-day-logging'

function makeSummary(
  overrides: Partial<HabitPlatformSummary> & {
    lastActiveDate?: string | null
    checkoffDayOutcome?: 'yes' | 'no' | null
  } = {}
): HabitPlatformSummary {
  const {
    lastActiveDate = null,
    checkoffDayOutcome = null,
    alternativeFulfillment,
    habitHealth,
    ...rest
  } = overrides

  return {
    habitId: 'podcasts',
    habitName: 'Podcasts',
    archetypeId: 'custom',
    archetypeName: 'Checkoff',
    habitConsistency: {
      habitId: 'podcasts',
      referenceDate: '2026-07-12',
      performedDayCount: 1,
      currentStreak: 0,
      longestStreak: 1,
      attendanceRate7d: 0.2,
      attendanceRate30d: 0.1,
      averageGapDays: 2,
      lastActiveDate,
      activeDaysThisWeek: 1,
      recoveryPhase: 'active',
      confidence: 0.5,
      evidence: {
        inputsSummary: {},
        contributingFactors: [],
        excludedSignals: [],
      },
      generatedAt: '2026-07-12T12:00:00.000Z',
    },
    habitPerformance: {} as HabitPlatformSummary['habitPerformance'],
    habitSkill: {} as HabitPlatformSummary['habitSkill'],
    trainingIntent: {} as HabitPlatformSummary['trainingIntent'],
    habitReadiness: {} as HabitPlatformSummary['habitReadiness'],
    habitCoaching: {} as HabitPlatformSummary['habitCoaching'],
    habitHealth: habitHealth ?? ({} as HabitPlatformSummary['habitHealth']),
    health: {} as HabitPlatformSummary['health'],
    coaching: {} as HabitPlatformSummary['coaching'],
    currentFormLabel: '',
    currentFormDescription: '',
    checkoffDayOutcome,
    activitySummary: {} as HabitPlatformSummary['activitySummary'],
    alternativeFulfillment,
    ...rest,
  } as HabitPlatformSummary
}

describe('presentCheckoffHabitDayLogging', () => {
  it('shows Outcome Logging prompt when unanswered and Focus obligation is open', () => {
    const presentation = presentCheckoffHabitDayLogging({
      logs: [],
      referenceDate: '2026-07-12',
      habitName: 'Podcasts',
      applyFocusObligation: true,
      platformSummary: makeSummary(),
    })

    expect(presentation.showOutcomePrompt).toBe(true)
    expect(presentation.statusKind).toBe('unanswered')
    expect(presentation.pageDescription).toContain('Yes or No')
  })

  it('hides prompt when this habit already answered Yes today', () => {
    const presentation = presentCheckoffHabitDayLogging({
      logs: [
        buildLogDisplayRecord({
          logId: '1',
          date: '2026-07-12',
          metadata: { completionOutcome: 'yes' },
        }),
      ],
      referenceDate: '2026-07-12',
      habitName: 'Podcasts',
      applyFocusObligation: true,
      platformSummary: makeSummary({
        lastActiveDate: '2026-07-12',
        checkoffDayOutcome: 'yes',
      }),
    })

    expect(presentation.showOutcomePrompt).toBe(false)
    expect(presentation.statusKind).toBe('yes')
    expect(presentation.statusTitle).toBe(PRESENTATION_TERMINOLOGY.completedToday)
    expect(presentation.pageDescription).toContain(PRESENTATION_TERMINOLOGY.completedToday)
  })

  it('hides prompt when this habit already answered No today', () => {
    const presentation = presentCheckoffHabitDayLogging({
      logs: [
        buildLogDisplayRecord({
          logId: '1',
          date: '2026-07-12',
          metadata: { completionOutcome: 'no' },
        }),
      ],
      referenceDate: '2026-07-12',
      habitName: 'Podcasts',
      applyFocusObligation: true,
      platformSummary: makeSummary({ checkoffDayOutcome: 'no' }),
    })

    expect(presentation.showOutcomePrompt).toBe(false)
    expect(presentation.statusKind).toBe('no')
    expect(presentation.statusTitle).toBe('Not Today')
    expect(presentation.pageDescription).toContain('not in Completed Today')
  })

  it('explains alternative fulfillment the same way Dashboard Completed Today does', () => {
    const presentation = presentCheckoffHabitDayLogging({
      logs: [],
      referenceDate: '2026-07-12',
      habitName: 'Podcasts',
      applyFocusObligation: true,
      platformSummary: makeSummary({
        alternativeFulfillment: {
          clusterId: 'cluster-1',
          clusterLabel: 'Podcasts / Reading / Audiobooks',
          clusterProgress: 1,
          targetCount: 1,
          satisfied: true,
          isRepresentative: true,
          contributors: [
            {
              habitId: 'reading',
              habitName: 'Reading / Audiobooks',
              individualProgress: 1,
            },
          ],
          aggregationType: 'days',
        },
      }),
    })

    expect(presentation.showOutcomePrompt).toBe(false)
    expect(presentation.statusKind).toBe('alternative_fulfillment')
    expect(presentation.statusTitle).toBe('Completed via Reading / Audiobooks')
    expect(presentation.statusDetail).toContain('via Reading / Audiobooks')
    expect(presentation.pageDescription).toBe('Completed via Reading / Audiobooks.')
  })

  it('shows Outcome Logging prompt when weekly period is met but Habit Day RE is not complete (C7 Stage 3B)', () => {
    const presentation = presentCheckoffHabitDayLogging({
      logs: [],
      referenceDate: '2026-07-12',
      habitName: 'Podcasts',
      archetypeConfig: {
        habitExpectation: {
          frequency: 'weekly',
          targetCount: 3,
          deliberatePractice: false,
          priority: 'low',
        },
      },
      applyFocusObligation: true,
      platformSummary: makeSummary({
        habitHealth: {
          expectationEvaluation: {
            state: 'satisfied',
            baselineScore: 78,
            progressCount: 3,
            targetCount: 3,
            remainingPossible: 0,
            progressLabel: '3 / 3 sessions',
            suppressDailyRecencyPenalty: true,
            suppressLegacyAttention: true,
            useWeeklyCadence: true,
          },
        } as HabitPlatformSummary['habitHealth'],
      }),
    })

    expect(presentation.showOutcomePrompt).toBe(true)
    expect(presentation.statusKind).toBe('unanswered')
  })

  it('does not treat weekly consistencyStreak alone as Habit Day complete for checkoff overview', () => {
    const presentation = presentCheckoffHabitDayLogging({
      logs: [],
      referenceDate: '2026-07-12',
      habitName: 'Podcasts',
      archetypeConfig: {
        habitExpectation: {
          frequency: 'weekly',
          targetCount: 3,
          deliberatePractice: false,
          priority: 'low',
        },
      },
      applyFocusObligation: true,
      platformSummary: makeSummary({
        habitConsistency: {
          lastActiveDate: '2026-07-10',
          consistencyStreak: {
            frequency: 'weekly',
            targetCount: 3,
            currentStreak: 2,
            longestStreak: 4,
            currentWindowSatisfied: true,
            currentWindowProgressCount: 3,
            vacationWindowsExcluded: 1,
          },
        } as HabitPlatformSummary['habitConsistency'],
      }),
    })

    expect(presentation.statusKind).toBe('unanswered')
    expect(presentation.showOutcomePrompt).toBe(true)
  })

  it('does not flash unanswered while Focus relationship context is still loading', () => {
    const presentation = presentCheckoffHabitDayLogging({
      logs: [],
      referenceDate: '2026-07-12',
      habitName: 'Podcasts',
      applyFocusObligation: true,
      focusContextReady: false,
      platformSummary: makeSummary(),
    })

    expect(presentation.showOutcomePrompt).toBe(false)
    expect(presentation.statusKind).toBe('pending_focus_context')
  })
})
