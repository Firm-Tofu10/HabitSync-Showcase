import { describe, expect, it } from 'vitest'

import { getActivityArchetype } from '@/lib/archetypes/registry'
import { getTrainingIntentProfile } from '@/lib/training-intent/intent-profiles'

import { buildLearningCoachingProfile } from './coaching'
import { buildLearningCurrentForm, buildLearningSnapshot } from './current-form'
import { evaluateLearningHabit } from './evaluation'
import { parseStudySessions, resolveLearningMetricIds } from './logging'
import {
  computeConsistencyScore,
  computeStudyDayStreak,
  sumWeeklyStudyMinutes,
} from './study-aggregates'
import type { StudySessionEntry } from './types'
import { DEFAULT_WEEKLY_STUDY_GOAL_MINUTES, LEARNING_METRIC_NAMES } from './constants'

function session(
  date: string,
  minutes: number,
  overrides: Partial<StudySessionEntry> = {}
): StudySessionEntry {
  const performedAt = overrides.performedAt ?? `${date}T12:00:00.000Z`
  const {
    date: _overrideDate,
    performedAt: _overridePerformedAt,
    ...rest
  } = overrides

  return {
    logId: `${date}-${minutes}`,
    date,
    performedAt,
    loggedAt: overrides.loggedAt ?? performedAt,
    durationMinutes: minutes,
    topic: overrides.topic ?? 'Python Functions',
    lessonCompleted: overrides.lessonCompleted ?? false,
    projectWork: overrides.projectWork ?? false,
    ...rest,
  }
}

describe('learning archetype registration', () => {
  it('registers active learning definition with spec metrics', () => {
    const archetype = getActivityArchetype('learning')
    expect(archetype.status).toBe('active')
    expect(archetype.defaultCoachingSettings.enabled).toBe(true)
    expect(archetype.defaultMetrics.map((m) => m.name)).toEqual([
      LEARNING_METRIC_NAMES.STUDY_TIME,
      LEARNING_METRIC_NAMES.LESSONS,
      LEARNING_METRIC_NAMES.PROJECTS,
      LEARNING_METRIC_NAMES.QUIZ,
      LEARNING_METRIC_NAMES.RETENTION,
    ])
    expect(archetype.defaultCategories.map((c) => c.id)).toContain('programming')
    expect(archetype.defaultCategories.map((c) => c.id)).toContain('cybersecurity')
  })

  it('supports MAINTAIN, IMPROVE, INTENSIVE without WARMUP', () => {
    const profile = getTrainingIntentProfile('learning')
    expect(profile.supportedIntents).toEqual(['MAINTAIN', 'IMPROVE', 'INTENSIVE'])
    expect(profile.supportedIntents).not.toContain('WARMUP')
  })
})

describe('study logging', () => {
  it('parses Boot.dev-style session metadata', () => {
    const rows = parseStudySessions([
      {
        id: 'log-1',
        date: '2026-06-04',
        source: 'learning',
        session_timestamp: null,
        created_at: null,
        metadata: {
          entryType: 'learning_session',
          topic: 'Python Functions',
          durationMinutes: 45,
          lessonCompleted: true,
          difficulty: 3,
        },
        log_entries: [{ value: 45, metrics: { name: LEARNING_METRIC_NAMES.STUDY_TIME } }],
      },
      {
        id: 'log-2',
        date: '2026-06-04',
        source: 'learning',
        session_timestamp: null,
        created_at: null,
        metadata: {
          entryType: 'learning_session',
          topic: 'Web APIs',
          durationMinutes: 90,
          projectWork: true,
          difficulty: 4,
        },
        log_entries: [{ value: 90, metrics: { name: LEARNING_METRIC_NAMES.STUDY_TIME } }],
      },
    ])

    expect(rows).toHaveLength(2)
    expect(rows[0]?.lessonCompleted).toBe(true)
    expect(rows[1]?.projectWork).toBe(true)
    expect(sumWeeklyStudyMinutes(rows, '2026-06-04')).toBe(135)
  })

  it('parses optional learning progress metadata without changing metric entries', () => {
    const rows = parseStudySessions([
      {
        id: 'log-progress',
        date: '2026-07-12',
        source: 'learning',
        session_timestamp: '2026-07-12T12:00:00.000Z',
        created_at: '2026-07-12T12:00:00.000Z',
        metadata: {
          entryType: 'learning_session',
          topic: 'Boot.dev Chapter 6',
          durationMinutes: 60,
          progressUnit: 'Lessons',
          progressAmount: 10,
        },
        log_entries: [{ value: 60, metrics: { name: LEARNING_METRIC_NAMES.STUDY_TIME } }],
      },
    ])

    expect(rows[0]?.progressUnit).toBe('Lessons')
    expect(rows[0]?.progressAmount).toBe(10)
  })

  it('uses the date column when legacy session_timestamp disagrees with performed day', () => {
    const rows = parseStudySessions([
      {
        id: 'log-legacy',
        date: '2026-07-06',
        source: 'learning',
        session_timestamp: '2026-07-07T02:00:00.000Z',
        created_at: '2026-07-07T02:00:00.000Z',
        metadata: {
          entryType: 'learning_session',
          topic: 'Rust Ownership',
          durationMinutes: 45,
          lessonCompleted: false,
        },
        log_entries: [{ value: 45, metrics: { name: LEARNING_METRIC_NAMES.STUDY_TIME } }],
      },
    ])

    expect(rows[0]?.date).toBe('2026-07-06')
    expect(
      buildLearningSnapshot({
        sessions: rows,
        weeklyStudyGoalMinutes: DEFAULT_WEEKLY_STUDY_GOAL_MINUTES,
        referenceDate: '2026-07-06',
      }).todayStudyMinutes
    ).toBe(45)
  })

  it('resolves learning metric ids', () => {
    const ids = resolveLearningMetricIds([
      { id: 'm1', name: LEARNING_METRIC_NAMES.STUDY_TIME },
      { id: 'm2', name: LEARNING_METRIC_NAMES.LESSONS },
    ])
    expect(ids?.studyTime).toBe('m1')
    expect(ids?.lessons).toBe('m2')
  })
})

describe('learning coaching', () => {
  it('returns CONSISTENT for healthy rhythm', () => {
    const sessions = [
      '2026-06-04',
      '2026-06-03',
      '2026-06-02',
      '2026-06-01',
      '2026-05-31',
    ].map((date) => session(date, 45, { lessonCompleted: true }))

    const profile = buildLearningCoachingProfile({
      sessions,
      weeklyStudyGoalMinutes: 200,
      referenceDate: '2026-06-04',
    })

    expect(['CONSISTENT', 'INTENSIVE_PROGRESS']).toContain(profile.state)
    expect(profile.wins.length).toBeGreaterThan(0)
    expect(profile.suggestedFocus).toBeTruthy()
  })

  it('returns STALLED after long gap', () => {
    const sessions = [
      session('2026-05-20', 60),
      session('2026-05-19', 45),
    ]
    const profile = buildLearningCoachingProfile({
      sessions,
      weeklyStudyGoalMinutes: DEFAULT_WEEKLY_STUDY_GOAL_MINUTES,
      referenceDate: '2026-06-04',
    })
    expect(profile.state).toBe('STALLED')
    expect(profile.concerns.length).toBeGreaterThan(0)
  })
})

describe('learning current form', () => {
  it('reports ACCELERATING on rising volume', () => {
    const sessions = [
      session('2026-06-04', 90),
      session('2026-06-03', 80),
      session('2026-06-02', 70),
      session('2026-06-01', 20),
      session('2026-05-31', 15),
      session('2026-05-30', 10),
      session('2026-05-29', 10),
    ]
    const form = buildLearningCurrentForm({
      sessions,
      weeklyStudyGoalMinutes: 200,
      referenceDate: '2026-06-04',
    })
    expect(['ACCELERATING', 'ON_TRACK']).toContain(form.status)
  })
})

describe('learning evaluation', () => {
  it('tracks weekly time, consistency, completion, follow-through, projects', () => {
    const sessions = [
      session('2026-06-04', 45, { lessonCompleted: true }),
      session('2026-06-03', 60, { projectWork: true }),
      session('2026-06-02', 30, { lessonCompleted: true }),
    ]
    const evaluation = evaluateLearningHabit({
      sessions,
      weeklyStudyGoalMinutes: 300,
      referenceDate: '2026-06-04',
    })
    expect(evaluation.weeklyStudyMinutes).toBe(135)
    expect(evaluation.consistencyScore).toBeGreaterThan(0)
    expect(evaluation.completionRate).toBeGreaterThan(0)
    expect(evaluation.projectsCompleted).toBe(1)
    expect(evaluation.effectivenessScore).toBeGreaterThan(0)
  })
})

describe('study aggregates', () => {
  it('computes study day streak', () => {
    const sessions = [
      session('2026-06-04', 30),
      session('2026-06-03', 45),
      session('2026-06-02', 20),
    ]
    expect(computeStudyDayStreak(sessions, '2026-06-04')).toBe(3)
    expect(computeConsistencyScore(sessions, '2026-06-04')).toBeGreaterThan(0)
  })
})
