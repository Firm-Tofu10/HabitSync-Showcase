import { resolveScenarioClassification } from '@/lib/analytics/classification'
import type { ScenarioCategory } from '@/lib/analytics/classification/types'
import { computePerformanceGapPercent } from './current-form'
import { isValidMetricValue } from './compare'
import type { MetricDirection, SessionMetricValue, SessionRecord } from './types'

export const PRACTICE_BLOCK_WINDOW_MINUTES = 15
export const FATIGUE_MIN_SESSIONS_AFTER_PEAK = 2
export const FATIGUE_DECLINE_THRESHOLD_PERCENT = -3

const PRIMARY_METRIC_NAMES = ['Score', 'Accuracy'] as const

export type WarmupProfile = {
  warmupSessionCount: number
  warmupDurationMinutes: number
  warmupPercentage: number
}

export type PeakPerformanceProfile = {
  bestSession: SessionRecord | null
  bestMetricValues: Record<string, number>
  peakPositionInBlock: number | null
}

export type FatigueProfile = {
  fatigueDetected: boolean
  postPeakDeclinePercent: number | null
  sessionsAfterPeak: number
}

export type ConsistencyProfile = {
  variance: number | null
  standardDeviation: number | null
  scoreSpread: number | null
}

export type PracticeBlockFormProfile = {
  blockPeakForm: number | null
  blockAverageForm: number | null
  firstAttemptForm: number | null
}

export type PracticeBlockSession = {
  indexInBlock: number
  session: SessionRecord
  metricValue: number | null
}

export type PracticeBlock = {
  blockId: string
  scenarioId: string
  scenarioName: string
  category: ScenarioCategory
  startTime: string
  endTime: string
  sessionCount: number
  sessions: PracticeBlockSession[]
  metricId: string
  metricName: string
  metricUnit: string | null
  metricDirection: MetricDirection
  warmupProfile: WarmupProfile
  peakProfile: PeakPerformanceProfile
  fatigueProfile: FatigueProfile
  consistencyProfile: ConsistencyProfile
  formProfile: PracticeBlockFormProfile
}

export type SessionContextSignal = {
  scopeType: 'scenario' | 'category'
  scopeId: string
  scopeName: string
  metricId: string
  metricName: string
  metricUnit: string | null
  metricDirection: MetricDirection
  sampleBlockCount: number
  averageWarmupSessions: number | null
  averageWarmupPercentage: number | null
  averagePeakPosition: number | null
  fatigueRate: number | null
  averagePostPeakDeclinePercent: number | null
  averageVariance: number | null
  averageStandardDeviation: number | null
  averageScoreSpread: number | null
  blockPeakForm: number | null
  blockAverageForm: number | null
  firstAttemptForm: number | null
}

export type SessionContextOverviewItem = {
  category: ScenarioCategory
  blocks: number
  warmupPercentage: number | null
  fatigueRate: number | null
  consistencyStdDev: number | null
  peakPosition: number | null
}

export type SessionContextAnalytics = {
  practiceBlocks: PracticeBlock[]
  scenarioSignals: SessionContextSignal[]
  categorySignals: SessionContextSignal[]
  overviewItems: SessionContextOverviewItem[]
}

type BlockMetricDescriptor = {
  metricId: string
  metricName: string
  metricUnit: string | null
  metricDirection: MetricDirection
}

function timestampForSession(session: SessionRecord): string {
  return session.performedAt
}

function sortByChronology(sessions: SessionRecord[]): SessionRecord[] {
  return [...sessions].sort((a, b) => {
    const ta = timestampForSession(a)
    const tb = timestampForSession(b)
    if (ta && tb) {
      const cmp = ta.localeCompare(tb)
      if (cmp !== 0) {
        return cmp
      }
    } else if (ta && !tb) {
      return -1
    } else if (!ta && tb) {
      return 1
    }
    const dateCmp = a.date.localeCompare(b.date)
    if (dateCmp !== 0) {
      return dateCmp
    }
    return a.logId.localeCompare(b.logId)
  })
}

function findPrimaryMetric(metrics: SessionMetricValue[]): SessionMetricValue | null {
  for (const metricName of PRIMARY_METRIC_NAMES) {
    const found = metrics.find((m) => m.metricName === metricName)
    if (found) {
      return found
    }
  }
  return metrics[0] ?? null
}

function minutesBetween(aIso: string, bIso: string): number {
  const a = new Date(aIso).getTime()
  const b = new Date(bIso).getTime()
  return Math.abs(b - a) / 60000
}

function shouldJoinBlock(
  previous: SessionRecord,
  current: SessionRecord,
  windowMinutes: number
): boolean {
  if (!previous.scenarioId || !current.scenarioId) {
    return false
  }
  if (previous.scenarioId !== current.scenarioId) {
    return false
  }
  const previousTs = previous.performedAt
  const currentTs = current.performedAt
  return minutesBetween(previousTs, currentTs) <= windowMinutes
}

function computeVariance(values: number[]): number | null {
  if (values.length === 0) {
    return null
  }
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length
  const sumSquares = values.reduce((sum, value) => sum + (value - mean) ** 2, 0)
  return sumSquares / values.length
}

function average(numbers: Array<number | null>): number | null {
  const valid = numbers.filter((n): n is number => n !== null && Number.isFinite(n))
  if (valid.length === 0) {
    return null
  }
  return valid.reduce((sum, n) => sum + n, 0) / valid.length
}

function selectPeakIndex(values: number[], direction: MetricDirection): number | null {
  if (values.length === 0) {
    return null
  }
  let index = 0
  for (let i = 1; i < values.length; i += 1) {
    const current = values[i]
    const best = values[index]
    if (direction === 'higher_better') {
      if (current > best) {
        index = i
      }
    } else if (current < best) {
      index = i
    }
  }
  return index
}

function computeWarmupCount(
  values: number[],
  peakIndex: number,
  direction: MetricDirection
): number {
  if (values.length <= 1 || peakIndex <= 0) {
    return 0
  }
  const blockAvg = values.reduce((sum, value) => sum + value, 0) / values.length
  let count = 0
  for (let i = 0; i < peakIndex; i += 1) {
    const value = values[i]
    const next = values[i + 1]
    const belowAvg =
      direction === 'higher_better' ? value < blockAvg : value > blockAvg
    const ramping =
      direction === 'higher_better' ? next > value : next < value
    if (belowAvg || ramping) {
      count += 1
      continue
    }
    break
  }
  return count
}

function buildBlock(
  sessions: SessionRecord[],
  blockId: string
): PracticeBlock | null {
  if (sessions.length === 0) {
    return null
  }
  const scenarioId = sessions[0].scenarioId
  const scenarioName = sessions[0].scenarioName
  if (!scenarioId || !scenarioName) {
    return null
  }
  const metric = findPrimaryMetric(sessions[0].metrics)
  if (!metric) {
    return null
  }
  const metricValues = sessions
    .map((session) => session.metrics.find((m) => m.metricId === metric.metricId)?.value ?? null)
    .filter((value): value is number => value !== null && isValidMetricValue(value))
  if (metricValues.length === 0) {
    return null
  }
  const peakIndex = selectPeakIndex(metricValues, metric.direction)
  const peakSession =
    peakIndex !== null
      ? sessions[peakIndex]
      : null
  const warmupCount = peakIndex === null ? 0 : computeWarmupCount(metricValues, peakIndex, metric.direction)
  const startTime = sessions[0].performedAt
  const endSession = sessions[sessions.length - 1]
  const endTime = endSession.performedAt
  const category = resolveScenarioClassification({
    scenarioId,
    scenarioName,
  }).category
  const variance = computeVariance(metricValues)
  const standardDeviation = variance === null ? null : Math.sqrt(variance)
  const spread = Math.max(...metricValues) - Math.min(...metricValues)
  const postPeakValues =
    peakIndex === null ? [] : metricValues.slice(peakIndex + 1)
  const postPeakAverage = average(postPeakValues)
  const peakValue = peakIndex === null ? null : metricValues[peakIndex]
  const postPeakDeclinePercent =
    postPeakAverage !== null && peakValue !== null
      ? computePerformanceGapPercent(postPeakAverage, peakValue, metric.direction)
      : null
  const fatigueDetected =
    postPeakValues.length >= FATIGUE_MIN_SESSIONS_AFTER_PEAK &&
    postPeakDeclinePercent !== null &&
    postPeakDeclinePercent <= FATIGUE_DECLINE_THRESHOLD_PERCENT
  const warmupStart = sessions[0].performedAt
  const warmupEnd =
    warmupCount > 0 ? sessions[Math.min(warmupCount, sessions.length - 1)]?.performedAt : null
  const warmupDurationMinutes =
    warmupStart && warmupEnd ? Math.max(0, minutesBetween(warmupStart, warmupEnd)) : 0

  return {
    blockId,
    scenarioId,
    scenarioName,
    category,
    startTime,
    endTime,
    sessionCount: sessions.length,
    sessions: sessions.map((session, index) => ({
      indexInBlock: index + 1,
      metricValue:
        session.metrics.find((m) => m.metricId === metric.metricId)?.value ?? null,
      session,
    })),
    metricId: metric.metricId,
    metricName: metric.metricName,
    metricUnit: metric.unit,
    metricDirection: metric.direction,
    warmupProfile: {
      warmupSessionCount: warmupCount,
      warmupDurationMinutes,
      warmupPercentage: sessions.length === 0 ? 0 : (warmupCount / sessions.length) * 100,
    },
    peakProfile: {
      bestSession: peakSession ?? null,
      bestMetricValues:
        peakSession === null
          ? {}
          : Object.fromEntries(
              peakSession.metrics
                .filter((m) => isValidMetricValue(m.value))
                .map((m) => [m.metricId, m.value])
            ),
      peakPositionInBlock: peakIndex === null ? null : peakIndex + 1,
    },
    fatigueProfile: {
      fatigueDetected,
      postPeakDeclinePercent,
      sessionsAfterPeak: postPeakValues.length,
    },
    consistencyProfile: {
      variance,
      standardDeviation,
      scoreSpread: spread,
    },
    formProfile: {
      blockPeakForm: peakValue,
      blockAverageForm: average(metricValues),
      firstAttemptForm: metricValues[0] ?? null,
    },
  }
}

export function detectPracticeBlocks(
  sessions: SessionRecord[],
  windowMinutes = PRACTICE_BLOCK_WINDOW_MINUTES
): PracticeBlock[] {
  const ordered = sortByChronology(
    sessions.filter((s) => s.scenarioId && s.scenarioName)
  )
  const blocks: PracticeBlock[] = []
  let currentSessions: SessionRecord[] = []

  for (const session of ordered) {
    const previous = currentSessions[currentSessions.length - 1]
    if (!previous) {
      currentSessions = [session]
      continue
    }
    if (shouldJoinBlock(previous, session, windowMinutes)) {
      currentSessions.push(session)
      continue
    }
    const block = buildBlock(
      currentSessions,
      `${previous.scenarioId}:${previous.logId}`
    )
    if (block) {
      blocks.push(block)
    }
    currentSessions = [session]
  }

  if (currentSessions.length > 0) {
    const last = currentSessions[currentSessions.length - 1]
    const block = buildBlock(currentSessions, `${last.scenarioId}:${last.logId}`)
    if (block) {
      blocks.push(block)
    }
  }

  return blocks
}

function aggregateSignals(
  blocks: PracticeBlock[],
  scopeType: 'scenario' | 'category'
): SessionContextSignal[] {
  const grouped = new Map<string, PracticeBlock[]>()
  for (const block of blocks) {
    const key = scopeType === 'scenario' ? block.scenarioId : block.category
    const existing = grouped.get(key) ?? []
    existing.push(block)
    grouped.set(key, existing)
  }

  return Array.from(grouped.entries())
    .map(([scopeId, bucket]) => {
      const first = bucket[0]
      const scopeName =
        scopeType === 'scenario'
          ? first.scenarioName
          : first.category
      return {
        scopeType,
        scopeId,
        scopeName,
        metricId: first.metricId,
        metricName: first.metricName,
        metricUnit: first.metricUnit,
        metricDirection: first.metricDirection,
        sampleBlockCount: bucket.length,
        averageWarmupSessions: average(
          bucket.map((b) => b.warmupProfile.warmupSessionCount)
        ),
        averageWarmupPercentage: average(
          bucket.map((b) => b.warmupProfile.warmupPercentage)
        ),
        averagePeakPosition: average(
          bucket.map((b) => b.peakProfile.peakPositionInBlock)
        ),
        fatigueRate:
          bucket.length === 0
            ? null
            : (bucket.filter((b) => b.fatigueProfile.fatigueDetected).length /
                bucket.length) *
              100,
        averagePostPeakDeclinePercent: average(
          bucket.map((b) => b.fatigueProfile.postPeakDeclinePercent)
        ),
        averageVariance: average(
          bucket.map((b) => b.consistencyProfile.variance)
        ),
        averageStandardDeviation: average(
          bucket.map((b) => b.consistencyProfile.standardDeviation)
        ),
        averageScoreSpread: average(
          bucket.map((b) => b.consistencyProfile.scoreSpread)
        ),
        blockPeakForm: average(bucket.map((b) => b.formProfile.blockPeakForm)),
        blockAverageForm: average(
          bucket.map((b) => b.formProfile.blockAverageForm)
        ),
        firstAttemptForm: average(
          bucket.map((b) => b.formProfile.firstAttemptForm)
        ),
      } satisfies SessionContextSignal
    })
    .sort((a, b) => a.scopeName.localeCompare(b.scopeName))
}

function buildOverviewItems(
  categorySignals: SessionContextSignal[]
): SessionContextOverviewItem[] {
  return categorySignals.map((signal) => ({
    category: signal.scopeId as ScenarioCategory,
    blocks: signal.sampleBlockCount,
    warmupPercentage: signal.averageWarmupPercentage,
    fatigueRate: signal.fatigueRate,
    consistencyStdDev: signal.averageStandardDeviation,
    peakPosition: signal.averagePeakPosition,
  }))
}

export function buildSessionContextAnalytics(
  sessions: SessionRecord[]
): SessionContextAnalytics {
  const practiceBlocks = detectPracticeBlocks(sessions)
  const scenarioSignals = aggregateSignals(practiceBlocks, 'scenario')
  const categorySignals = aggregateSignals(practiceBlocks, 'category')
  return {
    practiceBlocks,
    scenarioSignals,
    categorySignals,
    overviewItems: buildOverviewItems(categorySignals),
  }
}

export function formatPercent(value: number | null): string {
  if (value === null) {
    return '—'
  }
  return `${value.toFixed(1)}%`
}

export function formatNumber(value: number | null): string {
  if (value === null) {
    return '—'
  }
  return value.toFixed(1)
}
