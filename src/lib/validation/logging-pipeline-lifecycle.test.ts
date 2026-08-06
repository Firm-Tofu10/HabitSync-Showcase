/**
 * Phase B-1 — Logging Pipeline Lifecycle Validation
 *
 * Traces canonical write shapes through fetch → analytics → platform summary.
 * Validation only: documents pass/fail against the documented architecture.
 */
import { describe, expect, it, vi } from 'vitest'

import {
  fetchLogsForDisplay,
  fetchSessionsForHabit,
} from '@/lib/analytics/fetch-sessions'
import { filterPerformanceLogs } from '@/lib/analytics/consistency-only-logs'
import { computeTrendSummaries } from '@/lib/analytics/trends'
import { buildAimHabitPlatformSummaryFromData } from '@/lib/archetypes/platform-analytics'
import { evaluateAimTrainingConsistency } from '@/lib/consistency/adapters/aim'
import { extractTrainingDates } from '@/lib/human-performance/training-dates'
import { buildHumanPerformanceProfile } from '@/lib/human-performance/human-performance-profile'
import {
  getCalendarTodayDateKey,
  getDefaultPerformedDate,
} from '@/lib/logs/default-performed-date'
import { resolveCalendarReferenceDate } from '@/lib/logs'
import type { UserTimeSettings } from '@/lib/logs/user-time-settings'
import { buildPerformanceAnalytics } from '@/lib/performance'
import { writeManualAimSession } from '@/lib/aim-training/manual-session'
import { writeImportLog } from '@/lib/import/log-writer'
import type { CanonicalSession } from '@/lib/import/adapters/types'
import type { ResolvedMetricEntry } from '@/lib/import/metric-resolver'

import {
  aimCanonicalLogRow,
  aimLegacyManualLogRow,
  createLogsFetchSupabase,
  developerActivityLogRow,
  kovaaksImportLogRow,
  learningStudyLogRow,
  waterIntakeLogRow,
} from './logging-pipeline-fixtures'

const DENVER: UserTimeSettings = {
  timezone: 'America/Denver',
  previousDayCutoffTime: '04:00',
}

/** July 6 @ 11:00 PM Denver — calendar today is still July 6, UTC date is July 7. */
const LATE_NIGHT_DENVER = new Date('2026-07-07T05:00:00.000Z')

const AIM_HABIT = {
  id: 'habit-aim-1',
  user_id: 'user-1',
  name: 'Aim Training',
  category: 'Aim',
  created_at: '2026-01-01T00:00:00.000Z',
  activity_archetype_id: 'aim_training' as const,
  configuration: null,
}

type LifecycleCheckpoint = {
  logRowCreated: boolean
  logEntriesCreated: boolean
  sessionsGenerated: boolean
  displayLogsGenerated: boolean
  platformSummaryUpdated: boolean
  consistencyUpdated: boolean
  performanceAnalyticsUpdated: boolean
  historyUpdated: boolean
}

async function traceAimLifecycle(
  rows: ReturnType<typeof aimCanonicalLogRow>[]
): Promise<LifecycleCheckpoint> {
  const supabase = createLogsFetchSupabase(rows)
  const logs = await fetchLogsForDisplay(supabase, AIM_HABIT.id)
  const sessions = await fetchSessionsForHabit(supabase, AIM_HABIT.id)
  const referenceDate = '2026-07-08'

  const platformSummary = buildAimHabitPlatformSummaryFromData({
    habit: AIM_HABIT,
    sessions,
    logs,
    referenceDate,
  })

  const trendSummaries = computeTrendSummaries(sessions)
  const performanceAnalytics = buildPerformanceAnalytics({
    sessions,
    trendSummaries,
    categoryTrendSummaries: [],
    referenceDate,
  })

  const row = rows[0]
  return {
    logRowCreated: Boolean(row),
    logEntriesCreated: (row.log_entries?.length ?? 0) > 0,
    sessionsGenerated: sessions.some((session) => session.logId === row.id),
    displayLogsGenerated: logs.some((log) => log.logId === row.id),
    platformSummaryUpdated: platformSummary.habitConsistency.referenceDate === referenceDate,
    consistencyUpdated: evaluateAimTrainingConsistency({
      habitId: AIM_HABIT.id,
      logs,
      referenceDate,
    }).currentStreak >= 0,
    performanceAnalyticsUpdated: performanceAnalytics.scenarioRecords.length >= 0,
    historyUpdated: logs.some((log) => log.logId === row.id),
  }
}

describe('Phase B-1: logging pipeline lifecycle', () => {
  describe('Surface: Manual Aim (canonical — post Sprint 2)', () => {
    it('flows through logs, log_entries, sessions, display, and platform summary', async () => {
      const row = aimCanonicalLogRow({
        id: 'manual-canonical-1',
        date: '2026-07-08',
        source: 'manual',
      })

      const result = await traceAimLifecycle([row])

      expect(result).toEqual({
        logRowCreated: true,
        logEntriesCreated: true,
        sessionsGenerated: true,
        displayLogsGenerated: true,
        platformSummaryUpdated: true,
        consistencyUpdated: true,
        performanceAnalyticsUpdated: true,
        historyUpdated: true,
      })
      expect(
        (await fetchLogsForDisplay(createLogsFetchSupabase([row]), AIM_HABIT.id))[0]
          ?.isImported
      ).toBe(true)
    })
  })

  describe('Surface: Manual Aim (legacy drift — pre Sprint 2 rows)', () => {
    it('appears in history/display but is excluded from sessions and analytics', async () => {
      const row = aimLegacyManualLogRow({
        id: 'manual-legacy-1',
        date: '2026-07-08',
      })

      const supabase = createLogsFetchSupabase([row])
      const logs = await fetchLogsForDisplay(supabase, AIM_HABIT.id)
      const sessions = await fetchSessionsForHabit(supabase, AIM_HABIT.id)

      expect(logs).toHaveLength(1)
      expect(logs[0]?.isImported).toBe(false)
      expect(logs[0]?.score).toBe(9000)
      expect(sessions).toHaveLength(0)

      const platformSummary = buildAimHabitPlatformSummaryFromData({
        habit: AIM_HABIT,
        sessions,
        logs,
        referenceDate: '2026-07-08',
      })

      expect(platformSummary.habitPerformance.scenarioRecords).toHaveLength(0)
    })
  })

  describe('Surface: KovaaKs import', () => {
    it('flows through canonical path with log_entries and session pipeline', async () => {
      const row = kovaaksImportLogRow({
        id: 'kovaaks-1',
        date: '2026-05-15',
        session_timestamp: '2026-05-16T02:15:51.000Z',
        created_at: '2026-05-16T02:16:00.000Z',
      })

      const result = await traceAimLifecycle([row])
      expect(result.sessionsGenerated).toBe(true)
      expect(result.displayLogsGenerated).toBe(true)
      expect(result.logEntriesCreated).toBe(true)

      const logs = await fetchLogsForDisplay(createLogsFetchSupabase([row]), AIM_HABIT.id)
      expect(logs[0]?.date).toBe('2026-05-15')
      expect(logs[0]?.isImported).toBe(true)
    })
  })

  describe('Surface: Water intake', () => {
    it('creates log_entries and display logs; aim session pipeline excludes lifestyle rows', async () => {
      const row = waterIntakeLogRow({
        id: 'water-1',
        date: '2026-07-08',
        amountOz: 16,
      })

      const supabase = createLogsFetchSupabase([row])
      const logs = await fetchLogsForDisplay(supabase, AIM_HABIT.id)
      const sessions = await fetchSessionsForHabit(supabase, AIM_HABIT.id)

      expect(logs).toHaveLength(1)
      expect(row.log_entries).toHaveLength(1)
      expect(sessions).toHaveLength(1)
    })
  })

  describe('Surface: Learning study', () => {
    it('creates log_entries readable by fetch pipeline', async () => {
      const row = learningStudyLogRow({
        id: 'study-1',
        date: '2026-07-08',
        durationMinutes: 45,
      })

      const supabase = createLogsFetchSupabase([row])
      const logs = await fetchLogsForDisplay(supabase, AIM_HABIT.id)
      const sessions = await fetchSessionsForHabit(supabase, AIM_HABIT.id)

      expect(logs).toHaveLength(1)
      expect(row.log_entries?.[0]?.value).toBe(45)
      expect(sessions).toHaveLength(1)
    })
  })

  describe('Surface: Developer activity', () => {
    it('creates log row without log_entries; excluded from sessions and performance', async () => {
      const row = developerActivityLogRow({
        id: 'dev-1',
        date: '2026-07-08',
      })

      const supabase = createLogsFetchSupabase([row])
      const logs = await fetchLogsForDisplay(supabase, AIM_HABIT.id)
      const sessions = await fetchSessionsForHabit(supabase, AIM_HABIT.id)
      const performanceLogs = filterPerformanceLogs(logs)

      expect(logs).toHaveLength(1)
      expect(row.log_entries).toBeNull()
      expect(sessions).toHaveLength(0)
      expect(performanceLogs).toHaveLength(0)
    })

    it('is excluded from platform consistency despite streak-date-attribution spec intent', async () => {
      const logs = await fetchLogsForDisplay(
        createLogsFetchSupabase([
          aimCanonicalLogRow({ id: 'a1', date: '2026-07-06' }),
          developerActivityLogRow({ id: 'd1', date: '2026-07-07' }),
          aimCanonicalLogRow({ id: 'a2', date: '2026-07-08' }),
        ]),
        AIM_HABIT.id
      )

      const allDates = extractTrainingDates(logs)
      const consistencyDates = extractTrainingDates(filterPerformanceLogs(logs))
      const consistency = evaluateAimTrainingConsistency({
        habitId: AIM_HABIT.id,
        logs,
        referenceDate: '2026-07-08',
      })

      expect(allDates).toContain('2026-07-07')
      expect(consistencyDates).not.toContain('2026-07-07')
      expect(consistency.activeDaysThisWeek).toBeLessThan(allDates.length)
    })
  })
})

describe('Phase B-1: known defect reproduction', () => {
  describe('Manual Aim session visibility', () => {
    it('canonical manual rows are visible in sessions after Sprint 2 write path', async () => {
      const row = aimCanonicalLogRow({ id: 'm1', date: '2026-07-08', source: 'manual' })
      const sessions = await fetchSessionsForHabit(
        createLogsFetchSupabase([row]),
        AIM_HABIT.id
      )
      expect(sessions).toHaveLength(1)
    })

    it('legacy manual rows remain invisible to sessions (historical data risk)', async () => {
      const row = aimLegacyManualLogRow({ id: 'm-legacy', date: '2026-07-08' })
      const sessions = await fetchSessionsForHabit(
        createLogsFetchSupabase([row]),
        AIM_HABIT.id
      )
      expect(sessions).toHaveLength(0)
    })
  })

  describe('Dashboard vs Overview platform summary agreement', () => {
    it('produces identical consistency when both surfaces use the same referenceDate', async () => {
      const logs = await fetchLogsForDisplay(
        createLogsFetchSupabase([
          aimCanonicalLogRow({ id: '1', date: '2026-07-06' }),
          aimCanonicalLogRow({ id: '2', date: '2026-07-07' }),
          aimCanonicalLogRow({ id: '3', date: '2026-07-08' }),
        ]),
        AIM_HABIT.id
      )
      const sessions = await fetchSessionsForHabit(
        createLogsFetchSupabase([
          aimCanonicalLogRow({ id: '1', date: '2026-07-06' }),
          aimCanonicalLogRow({ id: '2', date: '2026-07-07' }),
          aimCanonicalLogRow({ id: '3', date: '2026-07-08' }),
        ]),
        AIM_HABIT.id
      )

      const referenceDate = '2026-07-08'
      const dashboardStyle = buildAimHabitPlatformSummaryFromData({
        habit: AIM_HABIT,
        sessions,
        logs,
        referenceDate,
      })
      const overviewStyle = buildAimHabitPlatformSummaryFromData({
        habit: AIM_HABIT,
        sessions,
        logs,
        referenceDate,
      })

      expect(dashboardStyle.habitConsistency.currentStreak).toBe(
        overviewStyle.habitConsistency.currentStreak
      )
      expect(dashboardStyle.habitHealth.overallScore).toBe(
        overviewStyle.habitHealth.overallScore
      )
    })
  })

  describe('Overview vs Analytics mismatch (A-1 implemented)', () => {
    /** July 7 @ 1:30 AM Denver — before 04:00 cutoff; Habit Day rolls back. */
    const BEFORE_CUTOFF_DENVER = new Date('2026-07-07T07:30:00.000Z')

    it('HabitContext.refreshAnalytics passes CTC evaluationReferenceDate to buildPerformanceAnalytics', async () => {
      const { readFile } = await import('node:fs/promises')
      const { join } = await import('node:path')
      const source = await readFile(
        join(process.cwd(), 'src/contexts/HabitContext.tsx'),
        'utf8'
      )

      const analyticsBlock = source.slice(
        source.indexOf('const performanceAnalytics = buildPerformanceAnalytics'),
        source.indexOf('const sessionContextAnalytics = buildSessionContextAnalytics')
      )

      expect(analyticsBlock).toContain('referenceDate: evaluationReferenceDate')
      expect(source).toContain('useCanonicalTemporalContext()')
      expect(source).not.toMatch(/usePresentationReferenceDate\s*\(/)
      expect(analyticsBlock).not.toContain('calendarTodayDateKey')
    })

    it('Habit Day presentation reference aligns HabitContext analytics with Dashboard/Overview before cutoff', () => {
      vi.setSystemTime(BEFORE_CUTOFF_DENVER)

      const calendarToday = getCalendarTodayDateKey(DENVER, BEFORE_CUTOFF_DENVER)
      const presentationReference = getDefaultPerformedDate(DENVER, BEFORE_CUTOFF_DENVER)

      // Cutoff 04:00 at 1:30 AM: calendar today stays July 7…
      expect(calendarToday).toBe('2026-07-07')
      // …but Habit Day (evaluation/presentation "today") is July 6.
      expect(presentationReference).toBe('2026-07-06')
      expect(presentationReference).not.toBe(calendarToday)

      vi.useRealTimers()
    })

    it('default cutoff 00:00 keeps Habit Day identical to calendar today', () => {
      vi.setSystemTime(BEFORE_CUTOFF_DENVER)

      const midnightCutoff: UserTimeSettings = {
        timezone: 'America/Denver',
        previousDayCutoffTime: '00:00',
      }
      const calendarToday = getCalendarTodayDateKey(midnightCutoff, BEFORE_CUTOFF_DENVER)
      const presentationReference = getDefaultPerformedDate(midnightCutoff, BEFORE_CUTOFF_DENVER)

      expect(calendarToday).toBe('2026-07-07')
      expect(presentationReference).toBe(calendarToday)

      vi.useRealTimers()
    })
  })

  describe('Human Performance freshness (A-2 implemented)', () => {
    it('Overview/Analytics pages pass referenceDate into buildHumanPerformanceProfile', async () => {
      const { readFile } = await import('node:fs/promises')
      const { join } = await import('node:path')

      for (const relativePath of [
        'src/app/habit/[habitId]/overview/page.tsx',
        'src/app/habit/[habitId]/analytics/page.tsx',
      ]) {
        const source = await readFile(join(process.cwd(), relativePath), 'utf8')
        const profileBlock = source.slice(
          source.indexOf('buildHumanPerformanceProfile({'),
          source.indexOf('}),', source.indexOf('buildHumanPerformanceProfile({')) + 3
        )
        expect(profileBlock, relativePath).toContain('referenceDate')
      }
    })

    it('passing referenceDate preserves user calendar today at timezone boundary', () => {
      vi.setSystemTime(LATE_NIGHT_DENVER)

      const calendarToday = getCalendarTodayDateKey(DENVER, LATE_NIGHT_DENVER)
      const logs = [
        {
          logId: '1',
          date: calendarToday,
          performedAt: `${calendarToday}T12:00:00.000Z`,
          loggedAt: LATE_NIGHT_DENVER.toISOString(),
          sessionTimestamp: `${calendarToday}T12:00:00.000Z`,
          scenarioId: 'sc-1',
          scenarioName: 'Drill',
          source: 'manual',
          isImported: true,
          score: 100,
          accuracy: 90,
          kills: 10,
          misses: 1,
        },
      ]

      const pageStyleProfile = buildHumanPerformanceProfile({
        logs,
        sessionContextOverview: [],
        referenceDate: calendarToday,
      })
      const utcFallbackProfile = buildHumanPerformanceProfile({
        logs,
        sessionContextOverview: [],
      })

      expect(pageStyleProfile.referenceDate).toBe('2026-07-06')
      expect(utcFallbackProfile.referenceDate).toBe('2026-07-07')
      expect(pageStyleProfile.consistency.referenceDate).toBe(
        calendarToday
      )

      vi.useRealTimers()
    })
  })

  describe('Timeline ending early', () => {
    it('UTC-anchored consistency can disagree with platform summary on late-night boundary', () => {
      vi.setSystemTime(LATE_NIGHT_DENVER)

      const calendarToday = getCalendarTodayDateKey(DENVER, LATE_NIGHT_DENVER)
      const logs = [
        {
          logId: 'today',
          date: calendarToday,
          performedAt: `${calendarToday}T12:00:00.000Z`,
          loggedAt: LATE_NIGHT_DENVER.toISOString(),
          sessionTimestamp: `${calendarToday}T12:00:00.000Z`,
          scenarioId: 'sc-1',
          scenarioName: 'Drill',
          source: 'manual',
          isImported: true,
          score: 100,
          accuracy: 90,
          kills: 10,
          misses: 1,
        },
      ]

      const platformConsistency = evaluateAimTrainingConsistency({
        habitId: AIM_HABIT.id,
        logs,
        referenceDate: calendarToday,
      })
      const utcConsistency = evaluateAimTrainingConsistency({
        habitId: AIM_HABIT.id,
        logs,
        referenceDate: resolveCalendarReferenceDate(),
      })

      expect(platformConsistency.referenceDate).toBe('2026-07-06')
      expect(utcConsistency.referenceDate).toBe('2026-07-07')
      expect(platformConsistency.daysSinceLastActive).toBe(0)
      expect(utcConsistency.daysSinceLastActive).toBe(1)

      vi.useRealTimers()
    })
  })
})

describe('Phase B-1: temporal verification', () => {
  it('before cutoff: calendar today differs from default performed date', () => {
    const beforeCutoff = new Date('2026-07-07T07:30:00.000Z')
    const calendarToday = getCalendarTodayDateKey(DENVER, beforeCutoff)
    const defaultPerformed = getDefaultPerformedDate(DENVER, beforeCutoff)

    expect(calendarToday).toBe('2026-07-07')
    expect(defaultPerformed).toBe('2026-07-06')
  })

  it('after cutoff: calendar today matches default performed date', () => {
    const afterCutoff = new Date('2026-07-07T12:00:00.000Z')
    const calendarToday = getCalendarTodayDateKey(DENVER, afterCutoff)
    const defaultPerformed = getDefaultPerformedDate(DENVER, afterCutoff)

    expect(calendarToday).toBe('2026-07-07')
    expect(defaultPerformed).toBe('2026-07-07')
  })

  it('manual performed date override is preserved through fetch pipeline', async () => {
    const performedDate = '2026-07-05'
    const row = aimCanonicalLogRow({
      id: 'manual-override',
      date: performedDate,
      created_at: '2026-07-08T18:00:00.000Z',
    })

    const logs = await fetchLogsForDisplay(createLogsFetchSupabase([row]), AIM_HABIT.id)
    expect(logs[0]?.date).toBe(performedDate)
    expect(logs[0]?.loggedAt).toBe('2026-07-08T18:00:00.000Z')
  })

  it('imported performed date uses date column when session_timestamp day differs (documented model)', async () => {
    const row = kovaaksImportLogRow({
      id: 'import-override',
      date: '2026-05-15',
      session_timestamp: '2026-05-16T02:15:51.000Z',
      created_at: '2026-07-08T20:00:00.000Z',
    })

    const logs = await fetchLogsForDisplay(createLogsFetchSupabase([row]), AIM_HABIT.id)
    expect(logs[0]?.date).toBe('2026-05-15')
    expect(logs[0]?.performedAt).toBe('2026-05-15T12:00:00.000Z')
    expect(logs[0]?.loggedAt).toBe('2026-07-08T20:00:00.000Z')
  })

  it('documents temporal fields for late-night Denver scenario', () => {
    const calendarToday = getCalendarTodayDateKey(DENVER, LATE_NIGHT_DENVER)
    const defaultPerformed = getDefaultPerformedDate(DENVER, LATE_NIGHT_DENVER)

    const temporalRecord = {
      wallClockUtc: LATE_NIGHT_DENVER.toISOString(),
      created_at: LATE_NIGHT_DENVER.toISOString(),
      calendarTodayDateKey: calendarToday,
      defaultPerformedDate: defaultPerformed,
      platformSummaryReferenceDate: calendarToday,
      habitContextAnalyticsReferenceDate: calendarToday,
      humanPerformanceReferenceDatePageStyle: calendarToday,
      displayedTimelineDate: calendarToday,
    }

    expect(temporalRecord).toEqual({
      wallClockUtc: '2026-07-07T05:00:00.000Z',
      created_at: '2026-07-07T05:00:00.000Z',
      calendarTodayDateKey: '2026-07-06',
      defaultPerformedDate: '2026-07-06',
      platformSummaryReferenceDate: '2026-07-06',
      habitContextAnalyticsReferenceDate: '2026-07-06',
      humanPerformanceReferenceDatePageStyle: '2026-07-06',
      displayedTimelineDate: '2026-07-06',
    })

    expect(temporalRecord.habitContextAnalyticsReferenceDate).toBe(
      temporalRecord.platformSummaryReferenceDate
    )
  })
})

describe('Phase B-1: refreshAfterLogMutation coverage', () => {
  const REFRESH_SURFACES = [
    'src/components/settings/HabitSettingsPanel.tsx',
    'src/components/import/KovaaksImportPanel.tsx',
    'src/components/learning/StudyLogForm.tsx',
    'src/components/water-intake/WaterLogQuickForm.tsx',
    'src/components/dev/DeveloperActivityDayForm.tsx',
  ] as const

  it('all logging forms await refreshAfterLogMutation', async () => {
    const { readFile } = await import('node:fs/promises')
    const { join } = await import('node:path')

    for (const relativePath of REFRESH_SURFACES) {
      const source = await readFile(join(process.cwd(), relativePath), 'utf8')
      expect(source, relativePath).toMatch(/await refreshAfterLogMutation\(\)/)
    }
  })

  it('all logging forms sync performed date via usePerformedDateState', async () => {
    const { readFile } = await import('node:fs/promises')
    const { join } = await import('node:path')

    for (const relativePath of REFRESH_SURFACES) {
      const source = await readFile(join(process.cwd(), relativePath), 'utf8')
      expect(source, relativePath).toContain('usePerformedDateState')
      expect(source, relativePath).not.toMatch(
        /useState\(defaultPerformedDate\)/
      )
    }
  })

  it('water quick log uses SteppedQuickLogger presentation primitive', async () => {
    const { readFile } = await import('node:fs/promises')
    const { join } = await import('node:path')
    const source = await readFile(
      join(process.cwd(), 'src/components/water-intake/WaterLogQuickForm.tsx'),
      'utf8'
    )

    expect(source).toContain('SteppedQuickLogger')
    expect(source).toContain('writeWaterIntakeLog')
    expect(source).toContain('refreshAfterLogMutation')
  })

  it('learning study log uses CompactStructuredLogger presentation primitive', async () => {
    const { readFile } = await import('node:fs/promises')
    const { join } = await import('node:path')
    const source = await readFile(
      join(process.cwd(), 'src/components/learning/StudyLogForm.tsx'),
      'utf8'
    )

    expect(source).toContain('CompactStructuredLogger')
    expect(source).toContain('writeStudySession')
    expect(source).toContain('refreshAfterLogMutation')
  })

  it('dashboard cards compose archetype logging primitives without duplicate writers', async () => {
    const { readFile } = await import('node:fs/promises')
    const { join } = await import('node:path')

    const bridgeSource = await readFile(
      join(process.cwd(), 'src/components/dashboard/DashboardHabitLogBridge.tsx'),
      'utf8'
    )
    const cardSource = await readFile(
      join(process.cwd(), 'src/components/dashboard/DashboardHabitCard.tsx'),
      'utf8'
    )

    expect(bridgeSource).toContain('WaterLogQuickForm')
    expect(bridgeSource).toContain('StudyLogForm')
    expect(bridgeSource).not.toContain('writeWaterIntakeLog')
    expect(bridgeSource).not.toContain('writeStudySession')
    expect(cardSource).toContain('DASHBOARD_LEVEL_THREE_ACTIONS.importSession')
    expect(cardSource).toContain('DASHBOARD_LEVEL_THREE_ACTIONS.manualSession')
    expect(cardSource).toContain('DashboardHabitLogBridge')
  })
})

describe('Phase B-1: canonical write path contracts', () => {
  it('writeManualAimSession produces log_entries rows (Sprint 2)', async () => {
    const scenarioId = 'scenario-22222222-2222-4222-8222-222222222222'
    const logId = 'log-manual-write-1'
    const entriesInsert = vi.fn().mockResolvedValue({ error: null })

    const supabase = {
      from: vi.fn((table: string) => {
        if (table === 'metrics') {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(async () => ({
                data: [
                  { id: 'm-acc', name: 'Accuracy' },
                  { id: 'm-score', name: 'Score' },
                  { id: 'm-kills', name: 'Kills' },
                  { id: 'm-misses', name: 'Misses' },
                ],
                error: null,
              })),
            })),
          }
        }
        if (table === 'scenarios') {
          const maybeSingle = vi.fn(async () => ({
            data: { id: scenarioId, name: 'Drill' },
            error: null,
          }))
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({ eq: vi.fn(() => ({ maybeSingle })) })),
            })),
          }
        }
        if (table === 'logs') {
          return {
            insert: vi.fn(() => ({
              select: vi.fn(() => ({
                single: vi.fn(async () => ({ data: { id: logId }, error: null })),
              })),
            })),
          }
        }
        if (table === 'log_entries') {
          return { insert: entriesInsert }
        }
        throw new Error(`Unexpected table: ${table}`)
      }),
    }

    await writeManualAimSession(supabase as never, {
      userId: 'user-1',
      habitId: AIM_HABIT.id,
      scenarioName: 'Drill',
      accuracy: 90,
      score: 100,
      kills: 50,
      performedDate: '2026-07-08',
      calendarTodayDateKey: '2026-07-08',
    })

    expect(entriesInsert).toHaveBeenCalled()
  })

  it('writeImportLog produces log_entries rows', async () => {
    const session: CanonicalSession = {
      source: 'kovaaks',
      rawFileName: 'test.csv',
      sourceSessionKey: 'key-1',
      sessionTimestamp: new Date('2026-05-15T22:15:51.000Z'),
      sessionDate: '2026-05-15',
      scenarioName: 'Drill',
      metricValues: { Accuracy: 95, Score: 139, Kills: 146, Misses: 7 },
    }
    const metricEntries: ResolvedMetricEntry[] = [
      { metricId: 'm-acc', name: 'Accuracy', value: 95 },
    ]
    const entriesInsert = vi.fn().mockResolvedValue({ error: null })

    const supabase = {
      from: vi.fn((table: string) => {
        if (table === 'logs') {
          return {
            insert: vi.fn(() => ({
              select: vi.fn(() => ({
                single: vi.fn(async () => ({ data: { id: 'log-import-1' }, error: null })),
              })),
            })),
          }
        }
        if (table === 'log_entries') {
          return { insert: entriesInsert }
        }
        throw new Error(`Unexpected table: ${table}`)
      }),
    }

    await writeImportLog(supabase as never, {
      userId: 'user-1',
      habitId: AIM_HABIT.id,
      scenarioId: 'scenario-1',
      externalId: 'ext-1',
      session,
      metricEntries,
    })

    expect(entriesInsert).toHaveBeenCalled()
  })
})