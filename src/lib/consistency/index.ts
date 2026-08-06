/**
 * Shared consistency engine — streak primitives, rhythm evaluation, archetype adapters.
 * Spec: docs/architecture/system-specifications/consistency.md
 */
export {
  collectConsistencyStreakDateKeys,
  computeConsistencyStreak,
  computeLongestStreak,
  shiftDateKey,
  DEFAULT_MAX_FALLBACK_GAP_DAYS,
  type ConsistencyStreakOptions,
} from './streak'

export {
  filterDatesInCalendarWeek,
  getCalendarWeekRange,
  isDateInCalendarWeek,
} from './calendar-week'
export type { CalendarWeekRange } from './calendar-week'

export {
  anchorInNextWindow,
  anchorInPriorWindow,
  resolveExpectationWindowRange,
} from './expectation-window'
export type { ExpectationWindowFrequency, ExpectationWindowRange } from './expectation-window'

export {
  collectCanonicalStreakWindows,
  evaluateExpectationStreak,
  evaluateExpectationWindows,
  evaluateExpectationWindowsFromProgress,
} from './expectation-streak'
export type {
  ExpectationStreakOptions,
  ExpectationStreakResult,
  ExpectationWindowEvaluation,
  ExpectationWindowStatus,
} from './expectation-streak'

export type {
  ConsistencyEvaluationContext,
  ConsistencyEvidence,
  ConsistencyMetricComponent,
  ConsistencyResult,
  ConsistencyStreakResult,
  ConsistencyStreakVariantInput,
  ExpectationWindowSpec,
  FrequencySpec,
  HabitConsistencySignals,
  StreakVariantResult,
} from './types'

export {
  CONSISTENCY_ENGINE_VERSION,
  LONG_TERM_CONSISTENCY_WEIGHTS,
} from './types'

export {
  attendanceRate,
  computeLongTermConsistencyScore,
  countActiveInWindow,
  expectedActiveDays,
  listWindowDates,
  missedActiveDaysInWindow,
  uniqueSortedDates,
} from './rates'

export {
  averageGapDays,
  computeGapsBetweenDates,
  computeGapsInWindow,
  daysSinceLastActive,
  resolveLastActiveDate,
} from './gaps'

export { evaluateConsistency } from './evaluate'

export { computeConsistencyConfidence } from './confidence'

export {
  evaluateAimTrainingConsistency,
  AIM_TRAINING_DAYS_PER_WEEK,
} from './adapters/aim'
export type { AimConsistencyAdapterInput } from './adapters/aim'

export {
  evaluateLearningConsistency,
  LEARNING_DAYS_PER_WEEK,
} from './adapters/learning'
export type { LearningConsistencyAdapterInput } from './adapters/learning'

export {
  evaluateWaterIntakeConsistency,
  WATER_DAYS_PER_WEEK,
} from './adapters/water'
export type { WaterConsistencyAdapterInput } from './adapters/water'
