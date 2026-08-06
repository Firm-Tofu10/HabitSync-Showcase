import type { LogDisplayRecord } from '@/lib/analytics/types'
import {
  buildActivitySummary,
  presentFormStatus,
} from '@/lib/analytics/activity-summary'
import { evaluateCoaching } from '@/lib/coaching/evaluate'
import {
  buildLifestyleDailySummary,
  buildLifestyleExplainability,
  EMPTY_PRESCRIPTION_PLAN,
} from '@/lib/coaching/pipeline/lifestyle-pipeline'
import { evaluateConsistency } from '@/lib/consistency/evaluate'
import type { ConsistencyResult } from '@/lib/consistency'
import { resolveExpectationWindowSpec } from '@/lib/consistency/adapters/expectation-window'
import {
  resolveHabitVacationDateKeys,
  type CapacityContext,
} from '@/lib/capacity/resolve-capacity-context'
import { consistencyResultToProfile } from '@/lib/human-performance/consistency-analytics'
import { rhythmInputsFromConsistency } from '@/lib/health/adapters/consistency-contract'
import { buildBehavioralSignals } from '@/lib/health/signals'
import { evaluateHabitHealth } from '@/lib/health/evaluate'
import { evaluateWithHealthScorePersistence } from '@/lib/health/health-score-store'
import { buildExpectationHealthInput } from '@/lib/health/build-expectation-health-input'
import { toArchetypeHealthScore } from '@/lib/health/legacy-score'
import type { HabitHealthResult } from '@/lib/health/types'
import { extractTrainingDates } from '@/lib/human-performance/training-dates'
import { assemblePerformanceResult } from '@/lib/performance/evaluate'
import type { PerformanceResult } from '@/lib/performance/types'
import { evaluateReadiness } from '@/lib/readiness/evaluate'
import type { ReadinessResult } from '@/lib/readiness/types'
import { emptySkillResult, type SkillResult } from '@/lib/skill'
import { evaluateTrainingIntent } from '@/lib/training-intent/evaluate'
import type { TrainingIntentResult } from '@/lib/training-intent/types'
import type { Database } from '@/lib/database.types'
import { readPortfolioCadenceFromConfig } from '@/lib/alpha/cadence'
import { resolveHabitArchetypeConfiguration } from '@/lib/archetypes/configuration'
import { getActivityArchetypeOrDefault } from '@/lib/archetypes/registry'
import {
  filterCheckoffSuccessfulLogs,
  resolveCheckoffDayOutcome,
  type CheckoffCompletionOutcome,
} from '@/lib/habits/checkoff-completion-outcome'
import {
  countCheckoffSessionsInCalendarWeek,
  resolveCheckoffSessionTargetProgressCount,
} from '@/lib/habits/checkoff-expectation-progress'
import { resolveHabitExpectation } from '@/lib/habits/habit-expectation-defaults'
import {
  mapAimCoachingToShared,
  type SharedCoachingSummary,
} from '@/lib/archetypes/shared-coaching'
import { withSharedHabitPresentation } from '@/lib/archetypes/shared-habit-presentation'
import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import type { CoachingResult } from '@/lib/coaching/types'

type HabitRow = Database['public']['Tables']['habits']['Row']

const CHECKOFF_FOCUS = {
  MAINTAIN: "Answer Yes or No for today's Habit Day outcome.",
  IMPROVE: "Build consistency — log each day's outcome when you know it.",
  INTENSIVE: 'Prioritize recording outcomes on scheduled days this week.',
  WARMUP: 'Log a Yes or No to restart your rhythm.',
} as const

function resolveCheckoffExpectationProgressCount(input: {
  habit: HabitRow
  logs: LogDisplayRecord[]
  referenceDate: string
  activeDaysThisWeek: number
}): number {
  const expectation = resolveHabitExpectation(input.habit.archetype_config, input.habit.name)

  return resolveCheckoffSessionTargetProgressCount({
    expectation,
    logs: input.logs,
    referenceDate: input.referenceDate,
    activeDaysThisWeek: input.activeDaysThisWeek,
  })
}

function resolveCheckoffDaysPerWeek(habit: HabitRow): number {
  const fromConfig = readPortfolioCadenceFromConfig(habit.archetype_config)?.daysPerWeek
  if (typeof fromConfig === 'number' && fromConfig > 0) {
    return fromConfig
  }
  return 5
}

function evaluateCheckoffConsistency(
  habit: HabitRow,
  logs: LogDisplayRecord[],
  referenceDate: string,
  capacity?: CapacityContext
): ConsistencyResult {
  // Successful completions only — explicit `no` stays evidence but is not activity.
  const performedDateKeys = extractTrainingDates(filterCheckoffSuccessfulLogs(logs))
  const expectation = resolveHabitExpectation(habit.archetype_config, habit.name)

  return evaluateConsistency(
    {
      habitId: habit.id,
      archetypeId: 'custom',
      referenceDate,
      intendedFrequency: { daysPerWeek: resolveCheckoffDaysPerWeek(habit) },
      expectationWindow: resolveExpectationWindowSpec(expectation, 'custom'),
    },
    {
      performedDateKeys,
      activeDateKeys: performedDateKeys,
      vacationDateKeys: capacity ? resolveHabitVacationDateKeys(habit.id, capacity) : undefined,
    }
  )
}

function evaluateCheckoffHealth(
  habit: HabitRow,
  logs: LogDisplayRecord[],
  referenceDate: string,
  habitConsistency: ConsistencyResult
): HabitHealthResult {
  const performedDateKeys = extractTrainingDates(filterCheckoffSuccessfulLogs(logs))
  const habitCreatedAt = habit.created_at?.slice(0, 10) ?? referenceDate

  const signals = buildBehavioralSignals({
    performedDateKeys,
    completionEvents: performedDateKeys.map((performedDateKey) => ({
      performedDateKey,
      eventType: 'session',
    })),
    referenceDate,
    habitCreatedAt,
    intendedFrequency: { daysPerWeek: resolveCheckoffDaysPerWeek(habit) },
    consistency: rhythmInputsFromConsistency(habitConsistency),
  })

  return evaluateWithHealthScorePersistence(habit.id, referenceDate, (previousHealthScore) =>
    evaluateHabitHealth(
      {
        habitId: habit.id,
        archetypeId: 'custom',
        referenceDate,
        habitCreatedAt,
        intendedFrequency: { daysPerWeek: resolveCheckoffDaysPerWeek(habit) },
        previousHealthScore,
        expectationHealth: buildExpectationHealthInput({
          habitName: habit.name,
          archetypeId: 'custom',
          archetypeConfig: habit.archetype_config,
          referenceDate,
          activeDaysThisWeek: habitConsistency.activeDaysThisWeek ?? 0,
          weekCount: resolveCheckoffExpectationProgressCount({
            habit,
            logs,
            referenceDate,
            activeDaysThisWeek: habitConsistency.activeDaysThisWeek ?? 0,
          }),
          completionRate7d: habitConsistency.attendanceRate7d,
          activeToday: habitConsistency.lastActiveDate === referenceDate,
        }),
      },
      signals
    )
  )
}

function buildCheckoffPerformance(
  habitId: string,
  referenceDate: string
): PerformanceResult {
  return {
    ...assemblePerformanceResult({
      context: {
        habitId,
        archetypeId: 'custom',
        referenceDate,
      },
      sampleCount: 0,
    }),
    dominantFormStatus: 'STABLE',
  }
}

function buildCheckoffCoaching(input: {
  habitId: string
  referenceDate: string
  consistency: ConsistencyResult
  health: HabitHealthResult
  performance: PerformanceResult
  skill: SkillResult
  trainingIntent: TrainingIntentResult
  readiness: ReadinessResult
}): CoachingResult {
  const signals = {
    consistency: input.consistency,
    health: input.health,
    performance: input.performance,
    skill: input.skill,
    trainingIntent: input.trainingIntent,
    readiness: input.readiness,
  }

  return evaluateCoaching(
    {
      habitId: input.habitId,
      archetypeId: 'custom',
      referenceDate: input.referenceDate,
    },
    signals,
    {
      prescription: EMPTY_PRESCRIPTION_PLAN,
      prioritizedFindings: [],
      dailySummary: buildLifestyleDailySummary({
        referenceDate: input.referenceDate,
        signals,
        archetypeLabel: 'Checkoff',
        focusByIntent: CHECKOFF_FOCUS,
      }),
      explainability: buildLifestyleExplainability(signals),
      insights: [],
      narratives: [],
    }
  )
}

function mapCheckoffCoaching(
  habitCoaching: CoachingResult,
  stateLabel: string
): SharedCoachingSummary {
  const base = mapAimCoachingToShared(habitCoaching.dailySummary, stateLabel)
  return { ...base, archetypeId: 'custom' }
}

/** Presentation orchestration for simple checkoff habits (custom archetype). */
export function buildCustomCheckoffPlatformSummary(input: {
  habit: HabitRow
  logs: LogDisplayRecord[]
  referenceDate: string
  /** Optional — when supplied, wires real vacation pauses into the canonical Streak (Contract C9). */
  capacity?: CapacityContext
}): HabitPlatformSummary {
  const { habit, logs, referenceDate, capacity } = input
  const configuration = resolveHabitArchetypeConfiguration(habit)
  void configuration

  const habitConsistency = evaluateCheckoffConsistency(habit, logs, referenceDate, capacity)
  const consistencyProfile = consistencyResultToProfile(habitConsistency, logs)
  const habitHealth = evaluateCheckoffHealth(habit, logs, referenceDate, habitConsistency)
  const habitPerformance = buildCheckoffPerformance(habit.id, referenceDate)
  const habitSkill = emptySkillResult({
    habitId: habit.id,
    archetypeId: 'custom',
    referenceDate,
  })
  const trainingIntent = evaluateTrainingIntent(
    {
      habitId: habit.id,
      archetypeId: 'custom',
      referenceDate,
    },
    { selectedIntent: 'MAINTAIN', userDeclared: false }
  )
  const habitReadiness = evaluateReadiness(
    {
      habitId: habit.id,
      archetypeId: 'custom',
      referenceDate,
    },
    {
      trainingIntent,
      consistency: habitConsistency,
      health: habitHealth,
      performance: habitPerformance,
      skill: habitSkill,
    }
  )
  const habitCoaching = buildCheckoffCoaching({
    habitId: habit.id,
    referenceDate,
    consistency: habitConsistency,
    health: habitHealth,
    performance: habitPerformance,
    skill: habitSkill,
    trainingIntent,
    readiness: habitReadiness,
  })
  const formPresentation = presentFormStatus(habitPerformance.dominantFormStatus, {
    sampleCount: habitPerformance.sampleCount,
  })
  const archetype = getActivityArchetypeOrDefault('custom')
  const weekSessionCount = countCheckoffSessionsInCalendarWeek(logs, referenceDate)
  const checkoffDayOutcome: CheckoffCompletionOutcome | null = resolveCheckoffDayOutcome(
    logs,
    referenceDate
  )
  const successfulLogs = filterCheckoffSuccessfulLogs(logs)

  return withSharedHabitPresentation({
    habitId: habit.id,
    habitName: habit.name,
    archetypeId: 'custom',
    archetypeName: archetype.name,
    habitConsistency,
    habitPerformance,
    habitSkill,
    trainingIntent,
    habitReadiness,
    habitCoaching,
    habitHealth,
    health: toArchetypeHealthScore(habitHealth),
    coaching: mapCheckoffCoaching(habitCoaching, formPresentation.label),
    currentFormLabel: formPresentation.label,
    currentFormDescription: formPresentation.description,
    /**
     * Latest Habit Day answer (`yes` / `no`), or null when unanswered.
     * Engines still consume successful completions only via filtered date keys.
     */
    checkoffDayOutcome,
    activitySummary: {
      ...buildActivitySummary({
        archetypeId: 'aim_training',
        consistencyProfile,
        logs: successfulLogs,
        consistencyStreak: habitConsistency.consistencyStreak,
      }),
      weekSessionCount,
    },
  })
}
