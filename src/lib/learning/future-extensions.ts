/**
 * Future integration interfaces for learning archetype — declarations only.
 */

export type BootDevLessonRef = {
  courseId: string
  lessonId: string
  lessonTitle: string
}

export type BootDevImportSession = {
  platform: 'boot_dev'
  lesson: BootDevLessonRef
  durationMinutes: number
  completedAt: string
  quizScorePercent?: number
}

export interface BootDevIntegration {
  readonly platformId: 'boot_dev'
  fetchRecentSessions(userId: string, since: string): Promise<BootDevImportSession[]>
  mapSessionToStudyEntry(session: BootDevImportSession): unknown
}

export type UdemyCourseRef = {
  courseId: string
  courseTitle: string
}

export interface UdemyIntegration {
  readonly platformId: 'udemy'
  fetchCourseProgress(userId: string, courseId: string): Promise<{
    lecturesCompleted: number
    totalLectures: number
    minutesWatched: number
  }>
}

export interface CourseraIntegration {
  readonly platformId: 'coursera'
  fetchCertificationProgress(userId: string, programId: string): Promise<{
    modulesCompleted: number
    assessmentScores: number[]
  }>
}

export type CertificationTarget = {
  certificationId: string
  name: string
  provider: string
  targetDate?: string
  domains: string[]
}

export interface CertificationTrackingIntegration {
  readonly featureId: 'certification_tracking'
  listTargets(userId: string): Promise<CertificationTarget[]>
  recordDomainProgress(certificationId: string, domainId: string, percent: number): Promise<void>
}

export type RetentionTestResult = {
  topic: string
  scorePercent: number
  testedAt: string
  intervalDays: number
}

export interface RetentionTestingIntegration {
  readonly featureId: 'retention_testing'
  scheduleTest(topic: string, intervalDays: number): Promise<string>
  recordResult(result: RetentionTestResult): Promise<void>
}

export type SpacedRepetitionCard = {
  cardId: string
  topic: string
  nextReviewAt: string
  easeFactor: number
}

export interface SpacedRepetitionIntegration {
  readonly featureId: 'spaced_repetition'
  getDueCards(userId: string, date: string): Promise<SpacedRepetitionCard[]>
  reviewCard(cardId: string, quality: 0 | 1 | 2 | 3 | 4 | 5): Promise<void>
}

export type AiLearningCoachMessage = {
  role: 'coach' | 'user'
  content: string
  relatedTopic?: string
}

export interface AiLearningCoachIntegration {
  readonly featureId: 'ai_learning_coach'
  generateStudyPlan(input: {
    recentSessions: unknown[]
    weakTopics: string[]
    intent: string
  }): Promise<{ focus: string; messages: AiLearningCoachMessage[] }>
}

export type LearningPlatformIntegrations = {
  bootDev?: BootDevIntegration
  udemy?: UdemyIntegration
  coursera?: CourseraIntegration
  certification?: CertificationTrackingIntegration
  retention?: RetentionTestingIntegration
  spacedRepetition?: SpacedRepetitionIntegration
  aiCoach?: AiLearningCoachIntegration
}
