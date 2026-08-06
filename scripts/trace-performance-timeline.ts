/**
 * One-off runtime trace for Performance Timeline defect.
 * Usage: npx tsx scripts/trace-performance-timeline.ts
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { createClient } from '@supabase/supabase-js'

import { fetchSessionsForHabit } from '../src/lib/analytics/fetch-sessions'
import { computeTrendSummaries } from '../src/lib/analytics/trends'
import { computeCategoryTrendSummaries } from '../src/lib/analytics/category-trends'
import { buildAimHabitPlatformSummaryFromData } from '../src/lib/archetypes/platform-analytics'
import { buildPerformanceAnalytics } from '../src/lib/performance'
import { pickPrimaryMetricName } from '../src/components/visualizations/integration/model-helpers'
import { buildMetricTimeline } from '../src/lib/visualization'

const TARGET_LOG_ID = '04fb69a0-a369-46b7-927c-42e5db883dfe'
const HABIT_ID = 'c742765d-b5f6-4c67-b146-f02d2a64b753'

function loadEnvLocal(): void {
  const envPath = resolve(process.cwd(), '.env.local')
  const content = readFileSync(envPath, 'utf8')
  for (const line of content.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    const key = trimmed.slice(0, eq)
    const value = trimmed.slice(eq + 1)
    if (!process.env[key]) {
      process.env[key] = value
    }
  }
}

function section(title: string): void {
  console.log('\n' + '='.repeat(72))
  console.log(title)
  console.log('='.repeat(72))
}

async function main(): Promise<void> {
  loadEnvLocal()

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  section('1. logs row (newest kovaaks by created_at)')
  const { data: logRow, error: logError } = await supabase
    .from('logs')
    .select(
      'id, habit_id, date, session_timestamp, created_at, source, scenario_id, scenarios(name)'
    )
    .eq('id', TARGET_LOG_ID)
    .maybeSingle()

  if (logError) {
    console.log('ERROR:', logError.message)
  } else {
    console.log(JSON.stringify(logRow, null, 2))
  }

  section('2. log_entries')
  const { data: entries, error: entriesError } = await supabase
    .from('log_entries')
    .select('log_id, metric_id, value, metrics(id, name, unit, direction)')
    .eq('log_id', TARGET_LOG_ID)

  if (entriesError) {
    console.log('ERROR:', entriesError.message)
  } else {
    console.log(JSON.stringify(entries, null, 2))
  }

  section('3. fetchSessionsForHabit()')
  let sessions: Awaited<ReturnType<typeof fetchSessionsForHabit>> = []
  try {
    sessions = await fetchSessionsForHabit(supabase, HABIT_ID)
    const target = sessions.find((s) => s.logId === TARGET_LOG_ID)
    console.log('sessions.length:', sessions.length)
    console.log('target session found:', Boolean(target))
    if (target) {
      console.log('target session:', JSON.stringify(target, null, 2))
    } else {
      console.log('TARGET NOT IN SESSIONS — checking raw row mapping failure')
      const { data: raw } = await supabase
        .from('logs')
        .select(
          `id, date, session_timestamp, created_at, source, accuracy, score, kills, misses, scenario_id, scenarios ( name ), log_entries ( value, metrics ( id, name, unit, direction ) )`
        )
        .eq('id', TARGET_LOG_ID)
        .maybeSingle()
      console.log('raw LOG_SELECT row:', JSON.stringify(raw, null, 2))
    }
    const last = sessions.at(-1)
    console.log('last session.date:', last?.date ?? null)
    console.log('last session.logId:', last?.logId ?? null)
    console.log(
      'all unique session dates (last 5):',
      [...new Set(sessions.map((s) => s.date))].sort().slice(-5)
    )
  } catch (error) {
    console.log('fetchSessionsForHabit threw:', error)
  }

  section('4. HabitContext equivalent (sessions state snapshot)')
  console.log('sessions.length:', sessions.length)
  const lastSession = sessions.at(-1)
  console.log('last session.date:', lastSession?.date ?? null)
  console.log('last session.logId:', lastSession?.logId ?? null)
  console.log(
    'target in sessions:',
    sessions.some((s) => s.logId === TARGET_LOG_ID)
  )

  section('5. buildPerformanceAnalytics()')
  const trendSummaries = computeTrendSummaries(sessions)
  const categoryTrendSummaries = computeCategoryTrendSummaries(sessions)
  const performanceAnalytics = buildPerformanceAnalytics({
    sessions,
    trendSummaries,
    categoryTrendSummaries,
  })
  const targetInAnyRecord = [...performanceAnalytics.scenarioRecords, ...performanceAnalytics.categoryRecords].some(
    (record) => record.lastUpdated === '2026-07-08' || record.scopeName?.includes('Suavetrack')
  )
  console.log('scenarioRecords.length:', performanceAnalytics.scenarioRecords.length)
  console.log('categoryRecords.length:', performanceAnalytics.categoryRecords.length)
  console.log('target date visible in records (2026-07-08):', targetInAnyRecord)
  const latestRecordDate = performanceAnalytics.scenarioRecords
    .map((r) => r.lastUpdated)
    .filter(Boolean)
    .sort()
    .at(-1)
  console.log('latest scenarioRecord.lastUpdated:', latestRecordDate ?? null)

  section('6. buildAimHabitPlatformSummaryFromData()')
  const referenceDate = '2026-07-09'
  const platformSummary = buildAimHabitPlatformSummaryFromData({
    habit: {
      id: HABIT_ID,
      user_id: 'trace',
      name: 'Aim Training',
      category: 'Aim',
      created_at: '2026-01-01T00:00:00.000Z',
      activity_archetype_id: 'aim_training',
      archetype_config: null,
      is_active: true,
    },
    sessions,
    logs: [],
    referenceDate,
      selectedIntent: 'MAINTAIN',
    userDeclaredIntent: true,
  })
  console.log('platformSummary.habitPerformance.scenarioRecords.length:', platformSummary.habitPerformance.scenarioRecords.length)
  console.log(
    'platformSummary referenceDate:',
    platformSummary.habitConsistency.referenceDate
  )

  section('7. buildMetricTimeline()')
  const metricName = pickPrimaryMetricName(sessions)
  console.log('pickPrimaryMetricName:', metricName)
  const timeline = buildMetricTimeline(sessions, {
    id: 'aim-performance-timeline',
    title: 'Performance Timeline',
    question: 'Am I improving?',
    metricName,
    archetypeId: 'aim_training',
  })
  const points = timeline.lines[0]?.points ?? []
  console.log('timeline point count:', points.length)
  console.log('newest x-axis date:', points.at(-1)?.x ?? null)
  console.log('newest point:', JSON.stringify(points.at(-1), null, 2))
  console.log(
    'target log date points on timeline:',
    points.filter((p) => p.x === '2026-07-08').length
  )
  console.log(
    'target session in timeline (by label):',
    points.some((p) => p.label?.includes('Suavetrack'))
  )
  const targetPoint = points.find((p) => p.label === 'Aimerz+ Week #7 - Suavetrack' && p.x === '2026-07-08')
  console.log('target scenario point on 2026-07-08:', JSON.stringify(targetPoint ?? null, null, 2))
  console.log('last 5 timeline dates:', [...new Set(points.map((p) => p.x))].sort().slice(-5))

  section('8. VisualizationRenderer input (TrendSeries model)')
  console.log(JSON.stringify(timeline, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
