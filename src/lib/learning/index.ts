export {
  DEFAULT_WEEKLY_STUDY_GOAL_MINUTES,
  LEARNING_LOG_SOURCE,
  LEARNING_METRIC_NAMES,
  LEARNING_TOPIC_CATEGORIES,
} from './constants'

export {
  formatStudyDurationValidationError,
  buildLearningStudyLogPrimaryFields,
  LEARNING_STUDY_DURATION_MAX,
  LEARNING_STUDY_DURATION_MIN,
  LEARNING_STUDY_DURATION_OPTIONS,
  LEARNING_STUDY_LOG_ADVANCED_FIELDS,
  LEARNING_STUDY_LOG_DEFAULTS,
  LEARNING_STUDY_LOG_PRIMARY_FIELDS,
  parseStudyDurationMinutes,
  resolveDefaultStudyTopic,
  resolveLearningQuickSessionPresets,
} from './study-log-config'

export type {
  BuildLearningAnalyticsInput,
  LearningCoachingInsight,
  LearningCoachingState,
  LearningCurrentForm,
  LearningDailyCoachingSummary,
  LearningEvaluationSummary,
  LearningFormStatus,
  StudySessionEntry,
  StudyTopicCategoryId,
} from './types'

export type {
  AiLearningCoachIntegration,
  BootDevIntegration,
  CertificationTrackingIntegration,
  CourseraIntegration,
  LearningPlatformIntegrations,
  RetentionTestingIntegration,
  SpacedRepetitionIntegration,
  UdemyIntegration,
} from './future-extensions'

export {
  buildDailyStudyMinutes,
  computeConsistencyScore,
  computeLessonCompletionRate,
  computeStudyDayStreak,
  countStudyDays,
  getActiveStudyDates,
  listRecentDates,
  sumWeeklyStudyMinutes,
} from './study-aggregates'

export {
  fetchStudySessions,
  parseStudySessions,
  resolveLearningMetricIds,
  resolveWeeklyStudyGoalMinutes,
  writeStudySession,
  type LearningLogRow,
  type StudySessionMetadata,
  type WriteStudySessionInput,
} from './logging'

export {
  computeExpectationProgressPercent,
  computeExpectationProgressPresentation,
  expectationToWeeklyStudyMinutes,
  resolveHabitWeeklyStudyGoalMinutes,
  type ExpectationProgressPresentation,
} from '@/lib/habits/habit-expectation-progress'

export { buildLearningCoachingProfile } from './coaching'
export { buildLearningCurrentForm, buildLearningSnapshot } from './current-form'
export { evaluateLearningHabit } from './evaluation'

import { buildLearningCoachingProfile } from './coaching'
import { buildLearningCurrentForm, buildLearningSnapshot } from './current-form'
import { evaluateLearningHabit } from './evaluation'
import type { BuildLearningAnalyticsInput } from './types'

export function buildLearningAnalytics(input: BuildLearningAnalyticsInput) {
  return {
    coaching: buildLearningCoachingProfile(input),
    currentForm: buildLearningCurrentForm(input),
    evaluation: evaluateLearningHabit(input),
    snapshot: buildLearningSnapshot(input),
  }
}
