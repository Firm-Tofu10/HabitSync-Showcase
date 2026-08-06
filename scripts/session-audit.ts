/**
 * Temporary session audit — loads today's Kovaaks fixture CSVs and runs the
 * HabitSync analytics pipeline (readiness calibration, warm-up optimization).
 * Run: npx tsx scripts/session-audit.ts
 */
import fs from 'node:fs'
import path from 'node:path'

import { buildPerformanceAnalytics, buildCurrentFormOverviewSummary } from '@/lib/analytics/current-form'
import { computeCategoryTrendSummaries } from '@/lib/analytics/category-trends'
import { buildSessionContextAnalytics } from '@/lib/analytics/session-context'
import type { PracticeBlock } from '@/lib/analytics/session-context'
import { computeTrendSummaries } from '@/lib/analytics/trends'
import type { SessionRecord } from '@/lib/analytics/types'
import { buildHumanPerformanceProfile } from '@/lib/human-performance/human-performance-profile'
import { parseKovaaksFile } from '@/lib/import/adapters/kovaaks/parser'
import {
  buildCalibratedReadinessProfile,
  buildReadinessCalibrationSummary,
  buildReadinessOutcomes,
  computeReadinessAccuracy,
} from '@/lib/training-intent/calibration'
import { buildReadinessProfile } from '@/lib/training-intent/readiness-modeling'
import { buildWarmupProfileV2 } from '@/lib/training-intent/warmup-profile-v2'
import { buildPersonalWarmupSummary } from '@/lib/training-intent/warmup-optimization/summary'
import { buildScenarioWarmupEffectiveness } from '@/lib/training-intent/warmup-optimization/scenario-effectiveness'

const SCORE_METRIC_ID = '22222222-2222-4222-8222-222222222222'
const FIXTURES_DIR = path.join(
  process.cwd(),
  'src/lib/import/adapters/kovaaks/fixtures'
)
const DATE_FILTER = process.argv[2] ?? '2026.06.16'

type WarmupClassification =
  | 'FAST_WARMUP'
  | 'NORMAL_WARMUP'
  | 'SLOW_WARMUP'
  | 'FATIGUE_RISK'

function classifyWarmup(block: PracticeBlock): WarmupClassification {
  const peak = block.peakProfile.peakPositionInBlock
  const warmupPct = block.warmupProfile.warmupPercentage
  const fatigue = block.fatigueProfile.fatigueDetected

  if (fatigue) return 'FATIGUE_RISK'
  if (peak !== null && peak <= 2 && warmupPct <= 25) return 'FAST_WARMUP'
  if ((peak !== null && peak >= 5) || warmupPct >= 50) return 'SLOW_WARMUP'
  return 'NORMAL_WARMUP'
}

function loadSessionsFromFixtures(dateFilter: string): SessionRecord[] {
  const files = fs
    .readdirSync(FIXTURES_DIR)
    .filter((file) => file.includes(dateFilter))
    .sort()

  if (files.length === 0) {
    throw new Error(`No fixture files matching "${dateFilter}" in ${FIXTURES_DIR}`)
  }

  const sessions: SessionRecord[] = []

  for (const file of files) {
    const content = fs.readFileSync(path.join(FIXTURES_DIR, file), 'utf8')
    const parsed = parseKovaaksFile(file, content)

    if (!parsed.ok) {
      console.error(`PARSE FAIL: ${file}`, parsed.errors)
      continue
    }

    for (const session of parsed.sessions) {
      const score =
        session.metricValues.Score ?? session.metricValues.Accuracy ?? null

      if (score === null) {
        console.warn(`SKIP (no score): ${file}`)
        continue
      }

      sessions.push({
        logId: session.sourceSessionKey,
        date: session.sessionDate,
        performedAt: session.sessionTimestamp.toISOString(),
        loggedAt: session.sessionTimestamp.toISOString(),
        sessionTimestamp: session.sessionTimestamp.toISOString(),
        scenarioId: session.scenarioName,
        scenarioName: session.scenarioName,
        source: 'kovaaks',
        metrics: [
          {
            metricId: SCORE_METRIC_ID,
            metricName: 'Score',
            unit: 'points',
            direction: 'higher_better',
            value: score,
          },
          ...(session.metricValues.Accuracy != null
            ? [
                {
                  metricId: 'accuracy',
                  metricName: 'Accuracy',
                  unit: '%',
                  direction: 'higher_better' as const,
                  value: session.metricValues.Accuracy,
                },
              ]
            : []),
        ],
      })
    }
  }

  return sessions.sort((a, b) =>
    (a.sessionTimestamp ?? '').localeCompare(b.sessionTimestamp ?? '')
  )
}

function printSection(title: string): void {
  console.log(`\n${'='.repeat(60)}`)
  console.log(title)
  console.log('='.repeat(60))
}

function main(): void {
  const sessions = loadSessionsFromFixtures(DATE_FILTER)

  printSection(`SESSION AUDIT — ${DATE_FILTER} (${sessions.length} runs)`)

  const trendSummaries = computeTrendSummaries(sessions)
  const categoryTrendSummaries = computeCategoryTrendSummaries(sessions)
  const performanceAnalytics = buildPerformanceAnalytics({
    sessions,
    trendSummaries,
    categoryTrendSummaries,
  })
  const ctx = buildSessionContextAnalytics(sessions)
  const currentFormSummary = buildCurrentFormOverviewSummary(
    performanceAnalytics.categoryRecords
  )
  const humanPerformanceProfile = buildHumanPerformanceProfile({
    logs: [],
    sessionContextOverview: ctx.overviewItems,
    referenceDate: DATE_FILTER.replace(/\./g, '-').slice(0, 10),
  })
  const warmupProfile = buildWarmupProfileV2({
    practiceBlocks: ctx.practiceBlocks,
    categorySignals: ctx.categorySignals,
  })
  const readinessProfile = buildReadinessProfile({
    sessionContextOverview: ctx.overviewItems,
    currentForm: currentFormSummary,
    humanPerformanceProfile,
    referenceDate: DATE_FILTER.replace(/\./g, '-').slice(0, 10),
  })
  const calibratedReadiness = buildCalibratedReadinessProfile({
    baseReadiness: readinessProfile,
    practiceBlocks: ctx.practiceBlocks,
    warmupProfile,
  })
  const calibrationSummary = buildReadinessCalibrationSummary(calibratedReadiness)
  const outcomes = buildReadinessOutcomes({
    practiceBlocks: ctx.practiceBlocks,
    warmupProfile,
  })
  const effectiveness = buildScenarioWarmupEffectiveness(ctx.practiceBlocks)
  const warmupSummary = buildPersonalWarmupSummary({
    practiceBlocks: ctx.practiceBlocks,
    warmupProfile,
    readiness: readinessProfile,
    intent: 'IMPROVE',
  })

  console.log('\n--- SESSION ORDER ---')
  for (const session of sessions) {
    const score = session.metrics.find((m) => m.metricName === 'Score')?.value
    console.log(
      session.sessionTimestamp,
      session.scenarioName,
      `score=${score?.toFixed(2) ?? 'n/a'}`
    )
  }

  printSection('PRACTICE BLOCKS')
  for (const block of ctx.practiceBlocks) {
    const scores = block.sessions
      .map((s) => s.metricValue)
      .filter((v): v is number => v !== null)
    const first = block.formProfile.firstAttemptForm
    const peak = block.formProfile.blockPeakForm
    const lift =
      first !== null && peak !== null && first !== 0
        ? ((peak - first) / first) * 100
        : null
    const outcome = outcomes.find((o) => o.blockId === block.blockId)

    console.log(
      JSON.stringify(
        {
          scenario: block.scenarioName,
          category: block.category,
          attempts: block.sessionCount,
          start: block.startTime,
          firstScore: first,
          peakScore: peak,
          scoreLiftPercent: lift !== null ? +lift.toFixed(1) : null,
          peakPos: block.peakProfile.peakPositionInBlock,
          warmupRuns: block.warmupProfile.warmupSessionCount,
          warmupPct: +block.warmupProfile.warmupPercentage.toFixed(1),
          fatigue: block.fatigueProfile.fatigueDetected,
          postPeakDecline: block.fatigueProfile.postPeakDeclinePercent,
          scores: scores.map((v) => +v.toFixed(2)),
          classification: classifyWarmup(block),
          predictedState: outcome?.predictedState,
          sessionOutcome: outcome?.sessionOutcome,
          aligned: outcome?.aligned,
        },
        null,
        2
      )
    )
  }

  printSection('CATEGORY SIGNALS')
  for (const signal of ctx.categorySignals) {
    console.log(
      signal.scopeName,
      JSON.stringify({
        blocks: signal.sampleBlockCount,
        avgWarmupPct: signal.averageWarmupPercentage?.toFixed(1),
        avgPeakPos: signal.averagePeakPosition?.toFixed(1),
        fatigueRate: signal.fatigueRate?.toFixed(1),
      })
    )
  }

  printSection('SCENARIO WARM-UP EFFECTIVENESS')
  for (const item of effectiveness) {
    console.log(
      item.scenarioName,
      JSON.stringify({
        category: item.category,
        effectivenessScore: item.effectivenessScore,
        peakPos: item.averageAttemptsBeforePeak,
        improvementPct: item.averageScoreImprovementPercent?.toFixed(1),
        fatigueTendency: `${(item.fatigueTendency * 100).toFixed(0)}%`,
      })
    )
  }

  printSection('READINESS & CALIBRATION')
  console.log('Base readiness:', {
    state: readinessProfile.state,
    score: readinessProfile.score,
    confidence: readinessProfile.confidence,
  })
  console.log(
    'Readiness accuracy:',
    `${computeReadinessAccuracy(outcomes)}%`,
    `(${outcomes.filter((o) => o.aligned).length}/${outcomes.length} aligned)`
  )
  console.log('Calibration summary:', calibrationSummary)
  console.log('Outcomes detail:')
  for (const outcome of outcomes) {
    console.log(
      `  ${outcome.category} @ ${outcome.date}: predicted=${outcome.predictedState}, outcome=${outcome.sessionOutcome}, aligned=${outcome.aligned}`
    )
  }

  printSection('WARM-UP OPTIMIZATION')
  console.log('Fastest categories:', warmupProfile.fastestCategories)
  console.log('Slowest categories:', warmupProfile.slowestCategories)
  console.log('Headline:', warmupSummary.headline)
  console.log('Ready-to-play:', warmupSummary.readyToPlay.state)
  console.log('Sequence steps:', warmupSummary.sequence.steps.length)
  warmupSummary.sequence.steps.forEach((step, index) => {
    console.log(
      `  ${index + 1}. ${step.scenarioName} (${step.category}) — ${step.rationale}`
    )
  })

  printSection('CURRENT FORM BY CATEGORY')
  for (const item of currentFormSummary) {
    console.log(
      item.scopeName,
      JSON.stringify({
        formStatus: item.formStatus,
        percentOfRecentPeak: item.percentOfRecentPeak?.toFixed(1),
        trendDirection: item.trendDirection,
      })
    )
  }

  printSection('AUDIT COMPLETE')
}

main()
