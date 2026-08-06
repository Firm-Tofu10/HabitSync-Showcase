import { resolveCalendarReferenceDate } from '@/lib/logs'
import type { SupabaseClient } from '@supabase/supabase-js'

import {
  buildActivitySummary,
  filterHabitsForPlatformDashboard,
  presentFormStatus,
  type HabitActivitySummary,
} from '@/lib/analytics/activity-summary'
import {
  evaluateAimTrainingPerformance,
  evaluateLearningPerformance,
  evaluateWaterIntakePerformance,
  type PerformanceResult,
} from '@/lib/performance'
import {
  evaluateAimTrainingSkill,
  emptySkillResult,
  type SkillResult,
} from '@/lib/skill'
import { fetchLogsForDisplay, fetchSessionsForHabit } from '@/lib/analytics/fetch-sessions'
import { computeCategoryTrendSummaries } from '@/lib/analytics/category-trends'
import { computeTrendSummaries } from '@/lib/analytics/trends'
import type { LogDisplayRecord, SessionRecord } from '@/lib/analytics/types'
import type { Database } from '@/lib/database.types'
import {
  evaluateAimTrainingConsistency,
  evaluateLearningConsistency,
  evaluateWaterIntakeConsistency,
  type ConsistencyResult,
} from '@/lib/consistency'
import { consistencyResultToProfile } from '@/lib/human-performance/consistency-analytics'
import {
  evaluateAimTrainingHealth,
  evaluateLearningHealth,
  evaluateWaterIntakeHealth,
  evaluateWithHealthScorePersistence,
  toArchetypeHealthScore,
  type ArchetypeHealthScore,
  type HabitHealthResult,
} from '@/lib/health'
import { buildExpectationHealthInput } from '@/lib/health/build-expectation-health-input'
import { resolveHabitExpectation } from '@/lib/habits/habit-expectation-defaults'
import type { CapacityContext } from '@/lib/capacity/resolve-capacity-context'
import { resolveHabitVacationDateKeys } from '@/lib/capacity/resolve-capacity-context'
import {
  buildLearningAnalytics,
  fetchStudySessions,
  resolveWeeklyStudyGoalMinutes,
  sumWeeklyStudyMinutes,
} from '@/lib/learning'
import {
  buildWaterIntakeAnalytics,
  DEFAULT_DAILY_GOAL_OZ,
  fetchWaterIntakeEntries,
  resolveDailyGoalOz,
} from '@/lib/water-intake'
import {
  evaluateAimTrainingIntent,
  evaluateLearningTrainingIntent,
  evaluateWaterIntakeTrainingIntent,
  localTrainingIntentStore,
  type TrainingIntentResult,
} from '@/lib/training-intent'
import type { TrainingIntent } from '@/lib/training-intent/types'
import {
  evaluateAimTrainingReadiness,
  evaluateLearningReadiness,
  evaluateWaterIntakeReadiness,
  type ReadinessResult,
} from '@/lib/readiness'
import {
  evaluateAimTrainingCoaching,
  evaluateLearningCoaching,
  evaluateWaterIntakeCoaching,
  type CoachingResult,
} from '@/lib/coaching'

import { getActivityArchetypeOrDefault } from './registry'
import { buildCustomCheckoffPlatformSummary } from './custom-platform-summary'
import { buildSleepPlatformSummary } from '@/lib/sleep/sleep-platform-summary'
import {
  mapAimCoachingToShared,
  type SharedCoachingSummary,
} from './shared-coaching'
import {
  healthScoreColor,
  withSharedHabitPresentation,
  type SharedHabitPresentation,
} from './shared-habit-presentation'
import type { ActivityArchetypeId } from './types'

export { healthScoreColor }
export type { SharedHabitPresentation }

type HabitRow = Database['public']['Tables']['habits']['Row']
type MetricRow = Database['public']['Tables']['metrics']['Row']

export type HabitPlatformSummary = {
  habitId: string
  habitName: string
  archetypeId: ActivityArchetypeId
  archetypeName: string
  /** Spec-compliant Health engine output (health-v2). */
  habitHealth: HabitHealthResult
  /** Spec-compliant Consistency engine output (consistency-v1). */
  habitConsistency: ConsistencyResult
  /** Spec-compliant Performance engine output (performance-v1). */
  habitPerformance: PerformanceResult
  /** Spec-compliant Skill engine output (skill-v1). */
  habitSkill: SkillResult
  /** Spec-compliant Training Intent engine output (training-intent-v1). */
  trainingIntent: TrainingIntentResult
  /** Spec-compliant Readiness engine output (readiness-v1). */
  habitReadiness: ReadinessResult
  /** Spec-compliant Coaching engine output (coaching-v1). */
  habitCoaching: CoachingResult
  /** Legacy dimension shape for dashboard score display — derived from habitHealth. */
  health: ArchetypeHealthScore
  coaching: SharedCoachingSummary
  currentFormLabel: string
  currentFormDescription: string
  activitySummary: HabitActivitySummary
  /**
   * Shared presentation model for Dashboard + Overview.
   * Assembled at Platform Summary composition — surfaces must not rebuild these labels.
   */
  sharedPresentation: SharedHabitPresentation
  /**
   * Checkoff only — latest Habit Day outcome for the summary reference date.
   * `null` / omitted = unanswered; `yes` = completed; `no` = explicit failure.
   */
  checkoffDayOutcome?: import('@/lib/habits/checkoff-completion-outcome').CheckoffCompletionOutcome | null
  /** Presentation metadata when this habit participates in shared alternative fulfillment. */
  alternativeFulfillment?: import('@/lib/habits/alternative-fulfillment').AlternativeFulfillmentPresentation
}

function resolveReferenceDate(referenceDate?: string): string {
  return resolveCalendarReferenceDate(referenceDate)
}

function resolveHabitCreatedAt(habit: HabitRow, referenceDate: string): string {
  return habit.created_at?.slice(0, 10) ?? referenceDate
}

function buildEmptySkillSummary(
  habitId: string,
  archetypeId: ActivityArchetypeId,
  referenceDate: string
): SkillResult {
  return emptySkillResult({
    habitId,
    archetypeId,
    referenceDate,
  })
}

function buildPlatformHealthFields(habitHealth: HabitHealthResult): {
  habitHealth: HabitHealthResult
  health: ArchetypeHealthScore
} {
  return {
    habitHealth,
    health: toArchetypeHealthScore(habitHealth),
  }
}

/** Peek prior-day score → evaluate → persist current score (Health store). */
function evaluatePlatformHabitHealth(
  habitId: string,
  referenceDate: string,
  evaluate: (previousHealthScore: number | null) => HabitHealthResult
): HabitHealthResult {
  return evaluateWithHealthScorePersistence(habitId, referenceDate, evaluate)
}

function mapCoachingResultToShared(
  archetypeId: ActivityArchetypeId,
  habitCoaching: CoachingResult,
  stateLabel?: string
): SharedCoachingSummary {
  const base = mapAimCoachingToShared(habitCoaching.dailySummary, stateLabel)
  return { ...base, archetypeId }
}

async function buildCustomCheckoffPlatformSummaryAsync(
  supabase: SupabaseClient<Database>,
  habit: HabitRow,
  referenceDate: string,
  capacity?: CapacityContext
): Promise<HabitPlatformSummary> {
  const logs = await fetchLogsForDisplay(supabase, habit.id)
  return buildCustomCheckoffPlatformSummary({ habit, logs, referenceDate, capacity })
}

async function buildSleepPlatformSummaryAsync(
  supabase: SupabaseClient<Database>,
  habit: HabitRow,
  referenceDate: string,
  capacity?: CapacityContext
): Promise<HabitPlatformSummary> {
  const logs = await fetchLogsForDisplay(supabase, habit.id)
  return buildSleepPlatformSummary({ habit, logs, referenceDate, capacity })
}

async function buildWaterPlatformSummary(
  supabase: SupabaseClient<Database>,
  habit: HabitRow,
  metrics: MetricRow[],
  referenceDate: string,
  capacity?: CapacityContext
): Promise<HabitPlatformSummary> {
  const entries = await fetchWaterIntakeEntries(supabase, habit.id)
  return buildWaterHabitPlatformSummaryFromData({
    habit,
    entries,
    metrics,
    referenceDate,
    capacity,
  })
}

export type WaterPlatformSummaryFromDataInput = {
  habit: HabitRow
  entries: Awaited<ReturnType<typeof fetchWaterIntakeEntries>>
  metrics: MetricRow[]
  referenceDate: string
  selectedIntent?: TrainingIntent
  userDeclaredIntent?: boolean
  /** Optional — when supplied, wires real vacation pauses into the canonical Streak (Contract C9). */
  capacity?: CapacityContext
}

/** Synchronous platform summary for water surfaces that already hold intake entries. */
export function buildWaterHabitPlatformSummaryFromData(
  input: WaterPlatformSummaryFromDataInput
): HabitPlatformSummary {
  const { habit, entries, metrics, referenceDate, capacity } = input
  const dailyGoalOz = resolveDailyGoalOz(metrics, DEFAULT_DAILY_GOAL_OZ)
  const archetype = getActivityArchetypeOrDefault('water_intake')
  const expectation = resolveHabitExpectation(habit.archetype_config, habit.name)
  const habitConsistency = evaluateWaterIntakeConsistency({
    habitId: habit.id,
    entries,
    dailyGoalOz,
    referenceDate,
    expectation,
    vacationDateKeys: capacity ? resolveHabitVacationDateKeys(habit.id, capacity) : undefined,
  })
  // Coaching / activity summary consume the same canonical Consistency Engine
  // result rather than evaluating it a second time (Consistency Contract § Engine Ownership).
  const analytics = buildWaterIntakeAnalytics({
    entries,
    dailyGoalOz,
    referenceDate,
    trainingIntent: input.selectedIntent,
    consistency: habitConsistency,
  })
  const habitHealth = evaluatePlatformHabitHealth(habit.id, referenceDate, (previousHealthScore) =>
    evaluateWaterIntakeHealth({
      habitId: habit.id,
      entries,
      dailyGoalOz,
      habitCreatedAt: resolveHabitCreatedAt(habit, referenceDate),
      referenceDate,
      previousHealthScore,
      habitConsistency,
      expectationHealth: buildExpectationHealthInput({
        habitName: habit.name,
        archetypeId: 'water_intake',
        archetypeConfig: habit.archetype_config,
        referenceDate,
        activeDaysThisWeek: habitConsistency.activeDaysThisWeek ?? 0,
        completionRate7d: habitConsistency.attendanceRate7d,
        activeToday: habitConsistency.lastActiveDate === referenceDate,
      }),
    })
  )
  const habitPerformance = evaluateWaterIntakePerformance({
    habitId: habit.id,
    entries,
    dailyGoalOz,
    referenceDate,
  })
  const formPresentation = presentFormStatus(habitPerformance.dominantFormStatus, {
    sampleCount: habitPerformance.sampleCount,
  })
  const trainingIntent = evaluateWaterIntakeTrainingIntent({
    habitId: habit.id,
    referenceDate,
    selectedIntent: input.selectedIntent,
    userDeclared: input.userDeclaredIntent,
  })
  const habitSkill = buildEmptySkillSummary(habit.id, 'water_intake', referenceDate)
  const habitReadiness = evaluateWaterIntakeReadiness({
    habitId: habit.id,
    referenceDate,
    trainingIntent,
    consistency: habitConsistency,
    health: habitHealth,
    performance: habitPerformance,
    skill: habitSkill,
  })
  const habitCoaching = evaluateWaterIntakeCoaching({
    habitId: habit.id,
    referenceDate,
    consistency: habitConsistency,
    health: habitHealth,
    performance: habitPerformance,
    skill: habitSkill,
    trainingIntent,
    readiness: habitReadiness,
  })

  return withSharedHabitPresentation({
    habitId: habit.id,
    habitName: habit.name,
    archetypeId: 'water_intake',
    archetypeName: archetype.name,
    habitConsistency,
    habitPerformance,
    habitSkill,
    trainingIntent,
    habitReadiness,
    habitCoaching,
    ...buildPlatformHealthFields(habitHealth),
    coaching: mapCoachingResultToShared('water_intake', habitCoaching, formPresentation.label),
    currentFormLabel: formPresentation.label,
    currentFormDescription: formPresentation.description,
    activitySummary: buildActivitySummary({
      archetypeId: 'water_intake',
      coaching: analytics.coaching,
      dailyGoalOz,
      consistencyStreak: habitConsistency.consistencyStreak,
    }),
  })
}

async function buildLearningPlatformSummary(
  supabase: SupabaseClient<Database>,
  habit: HabitRow,
  metrics: MetricRow[],
  referenceDate: string,
  capacity?: CapacityContext
): Promise<HabitPlatformSummary> {
  const sessions = await fetchStudySessions(supabase, habit.id)
  return buildLearningHabitPlatformSummaryFromData({
    habit,
    sessions,
    metrics,
    referenceDate,
    capacity,
  })
}

async function buildAimPlatformSummary(
  supabase: SupabaseClient<Database>,
  habit: HabitRow,
  referenceDate: string,
  capacity?: CapacityContext
): Promise<HabitPlatformSummary> {
  const [sessions, logs] = await Promise.all([
    fetchSessionsForHabit(supabase, habit.id),
    fetchLogsForDisplay(supabase, habit.id),
  ])

  const persistedIntent = localTrainingIntentStore.peekIntent(habit.id)

  return buildAimHabitPlatformSummaryFromData({
    habit,
    sessions,
    logs,
    referenceDate,
    capacity,
    ...(persistedIntent
      ? { selectedIntent: persistedIntent, userDeclaredIntent: true }
      : {}),
  })
}

export type AimPlatformSummaryFromDataInput = {
  habit: HabitRow
  sessions: SessionRecord[]
  logs: LogDisplayRecord[]
  referenceDate: string
  selectedIntent?: TrainingIntent
  userDeclaredIntent?: boolean
  /** Optional — when supplied, wires real vacation pauses into the canonical Streak (Contract C9). */
  capacity?: CapacityContext
}

export type LearningPlatformSummaryFromDataInput = {
  habit: HabitRow
  sessions: Awaited<ReturnType<typeof fetchStudySessions>>
  metrics: MetricRow[]
  referenceDate: string
  selectedIntent?: TrainingIntent
  userDeclaredIntent?: boolean
  /** Optional — when supplied, wires real vacation pauses into the canonical Streak (Contract C9). */
  capacity?: CapacityContext
}

/** Synchronous platform summary for client surfaces that already hold sessions/logs. */
export function buildAimHabitPlatformSummaryFromData(
  input: AimPlatformSummaryFromDataInput
): HabitPlatformSummary {
  const { habit, sessions, logs, referenceDate, capacity } = input
  const trendSummaries = computeTrendSummaries(sessions)
  const categoryTrendSummaries = computeCategoryTrendSummaries(sessions)
  const habitPerformance = evaluateAimTrainingPerformance({
    habitId: habit.id,
    sessions,
    trendSummaries,
    categoryTrendSummaries,
    referenceDate,
  })
  const expectation = resolveHabitExpectation(habit.archetype_config, habit.name)
  const habitConsistency = evaluateAimTrainingConsistency({
    habitId: habit.id,
    logs,
    referenceDate,
    expectation,
    vacationDateKeys: capacity ? resolveHabitVacationDateKeys(habit.id, capacity) : undefined,
  })
  const consistencyProfile = consistencyResultToProfile(habitConsistency, logs)
  const habitHealth = evaluatePlatformHabitHealth(habit.id, referenceDate, (previousHealthScore) =>
    evaluateAimTrainingHealth({
      habitId: habit.id,
      logs,
      habitCreatedAt: resolveHabitCreatedAt(habit, referenceDate),
      referenceDate,
      previousHealthScore,
      habitConsistency,
      expectationHealth: buildExpectationHealthInput({
        habitName: habit.name,
        archetypeId: 'aim_training',
        archetypeConfig: habit.archetype_config,
        referenceDate,
        activeDaysThisWeek: habitConsistency.activeDaysThisWeek ?? 0,
        completionRate7d: habitConsistency.attendanceRate7d,
        activeToday: habitConsistency.lastActiveDate === referenceDate,
      }),
    })
  )
  const habitSkill = evaluateAimTrainingSkill({
    habitId: habit.id,
    sessions,
    habitPerformance,
    categoryTrendSummaries,
    referenceDate,
  })
  const trainingIntent = evaluateAimTrainingIntent({
    habitId: habit.id,
    referenceDate,
    selectedIntent: input.selectedIntent,
    userDeclared: input.userDeclaredIntent,
  })
  const habitReadiness = evaluateAimTrainingReadiness({
    habitId: habit.id,
    referenceDate,
    trainingIntent,
    consistency: habitConsistency,
    health: habitHealth,
    performance: habitPerformance,
    skill: habitSkill,
    sessions,
  })
  const habitCoaching = evaluateAimTrainingCoaching({
    habitId: habit.id,
    referenceDate,
    consistency: habitConsistency,
    health: habitHealth,
    performance: habitPerformance,
    skill: habitSkill,
    trainingIntent,
    readiness: habitReadiness,
    categoryTrendSummaries,
    logs,
    sessions,
  })

  const formPresentation = presentFormStatus(
    habitPerformance.dominantFormStatus ?? 'STABLE',
    { sampleCount: habitPerformance.sampleCount }
  )
  const archetype = getActivityArchetypeOrDefault('aim_training')

  return withSharedHabitPresentation({
    habitId: habit.id,
    habitName: habit.name,
    archetypeId: 'aim_training',
    archetypeName: archetype.name,
    habitConsistency,
    habitPerformance,
    habitSkill,
    trainingIntent,
    habitReadiness,
    habitCoaching,
    ...buildPlatformHealthFields(habitHealth),
    coaching: mapCoachingResultToShared(
      'aim_training',
      habitCoaching,
      formPresentation.label
    ),
    currentFormLabel: formPresentation.label,
    currentFormDescription: formPresentation.description,
    activitySummary: buildActivitySummary({
      archetypeId: 'aim_training',
      consistencyProfile,
      logs,
      consistencyStreak: habitConsistency.consistencyStreak,
    }),
  })
}

/** Synchronous platform summary for learning surfaces that already hold session data. */
export function buildLearningHabitPlatformSummaryFromData(
  input: LearningPlatformSummaryFromDataInput
): HabitPlatformSummary {
  const { habit, sessions, metrics: _metrics, referenceDate, capacity } = input
  void _metrics
  const weeklyStudyGoalMinutes = resolveWeeklyStudyGoalMinutes({
    habitName: habit.name,
    archetypeConfig: habit.archetype_config,
  })
  const analytics = buildLearningAnalytics({
    sessions,
    weeklyStudyGoalMinutes,
    referenceDate,
    trainingIntent: input.selectedIntent,
  })
  const archetype = getActivityArchetypeOrDefault('learning')
  const expectation = resolveHabitExpectation(habit.archetype_config, habit.name)
  const habitConsistency = evaluateLearningConsistency({
    habitId: habit.id,
    sessions,
    referenceDate,
    expectation,
    vacationDateKeys: capacity ? resolveHabitVacationDateKeys(habit.id, capacity) : undefined,
  })
  const habitHealth = evaluatePlatformHabitHealth(habit.id, referenceDate, (previousHealthScore) =>
    evaluateLearningHealth({
      habitId: habit.id,
      sessions,
      habitCreatedAt: resolveHabitCreatedAt(habit, referenceDate),
      referenceDate,
      previousHealthScore,
      habitConsistency,
      expectationHealth: buildExpectationHealthInput({
        habitName: habit.name,
        archetypeId: 'learning',
        archetypeConfig: habit.archetype_config,
        referenceDate,
        activeDaysThisWeek: habitConsistency.activeDaysThisWeek ?? 0,
        weeklyStudyMinutes: sumWeeklyStudyMinutes(sessions, referenceDate),
        completionRate7d: habitConsistency.attendanceRate7d,
        activeToday: habitConsistency.lastActiveDate === referenceDate,
      }),
    })
  )
  const habitPerformance = evaluateLearningPerformance({
    habitId: habit.id,
    sessions,
    weeklyStudyGoalMinutes,
    referenceDate,
  })
  const formPresentation = presentFormStatus(habitPerformance.dominantFormStatus, {
    sampleCount: habitPerformance.sampleCount,
  })
  const trainingIntent = evaluateLearningTrainingIntent({
    habitId: habit.id,
    referenceDate,
    selectedIntent: input.selectedIntent,
    userDeclared: input.userDeclaredIntent,
  })
  const habitSkill = buildEmptySkillSummary(habit.id, 'learning', referenceDate)
  const habitReadiness = evaluateLearningReadiness({
    habitId: habit.id,
    referenceDate,
    trainingIntent,
    consistency: habitConsistency,
    health: habitHealth,
    performance: habitPerformance,
    skill: habitSkill,
  })
  const habitCoaching = evaluateLearningCoaching({
    habitId: habit.id,
    referenceDate,
    consistency: habitConsistency,
    health: habitHealth,
    performance: habitPerformance,
    skill: habitSkill,
    trainingIntent,
    readiness: habitReadiness,
  })

  return withSharedHabitPresentation({
    habitId: habit.id,
    habitName: habit.name,
    archetypeId: 'learning',
    archetypeName: archetype.name,
    habitConsistency,
    habitPerformance,
    habitSkill,
    trainingIntent,
    habitReadiness,
    habitCoaching,
    ...buildPlatformHealthFields(habitHealth),
    coaching: mapCoachingResultToShared('learning', habitCoaching, formPresentation.label),
    currentFormLabel: formPresentation.label,
    currentFormDescription: formPresentation.description,
    activitySummary: buildActivitySummary({
      archetypeId: 'learning',
      evaluation: analytics.evaluation,
      studyDayStreak: analytics.currentForm.studyDayStreak,
      sessions,
      referenceDate,
      weeklyStudyGoalMinutes,
      consistencyStreak: habitConsistency.consistencyStreak,
    }),
  })
}

export async function buildHabitPlatformSummary(
  supabase: SupabaseClient<Database>,
  habit: HabitRow,
  metrics: MetricRow[],
  referenceDate?: string,
  capacity?: CapacityContext
): Promise<HabitPlatformSummary> {
  const date = resolveReferenceDate(referenceDate)
  const archetypeId = (habit.activity_archetype_id ??
    'aim_training') as ActivityArchetypeId

  switch (archetypeId) {
    case 'water_intake':
      return buildWaterPlatformSummary(supabase, habit, metrics, date, capacity)
    case 'sleep':
      return buildSleepPlatformSummaryAsync(supabase, habit, date, capacity)
    case 'learning':
      return buildLearningPlatformSummary(supabase, habit, metrics, date, capacity)
    case 'custom':
      return buildCustomCheckoffPlatformSummaryAsync(supabase, habit, date, capacity)
    case 'aim_training':
    default:
      return buildAimPlatformSummary(supabase, habit, date, capacity)
  }
}

export async function buildAllHabitPlatformSummaries(
  supabase: SupabaseClient<Database>,
  habits: HabitRow[],
  referenceDate?: string,
  capacity?: CapacityContext
): Promise<HabitPlatformSummary[]> {
  const date = resolveReferenceDate(referenceDate)
  const dashboardHabits = filterHabitsForPlatformDashboard(habits)

  const summaries = await Promise.all(
    dashboardHabits.map(async (habit) => {
      const { data: metrics } = await supabase
        .from('metrics')
        .select('*')
        .eq('habit_id', habit.id)

      return buildHabitPlatformSummary(supabase, habit, metrics ?? [], date, capacity)
    })
  )

  return summaries.sort((a, b) => a.habitName.localeCompare(b.habitName))
}
