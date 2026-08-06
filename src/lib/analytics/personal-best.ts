import { isBetterPerformance, isValidMetricValue } from './compare'
import type {
  MetricDirection,
  PersonalBest,
  ScenarioPersonalBest,
  ScenarioPersonalBestGroup,
  SessionRecord,
} from './types'

type BestCandidate = {
  metricId: string
  metricName: string
  unit: string | null
  direction: MetricDirection
  scenarioId: string | null
  scenarioName: string | null
  value: number
  date: string
  logId: string
}

function toPersonalBest(candidate: BestCandidate): PersonalBest {
  return {
    metricId: candidate.metricId,
    metricName: candidate.metricName,
    unit: candidate.unit,
    direction: candidate.direction,
    value: candidate.value,
    date: candidate.date,
    scenarioName: candidate.scenarioName,
    logId: candidate.logId,
  }
}

function toScenarioPersonalBest(candidate: BestCandidate): ScenarioPersonalBest {
  return {
    scenarioId: candidate.scenarioId!,
    scenarioName: candidate.scenarioName!,
    metricId: candidate.metricId,
    metricName: candidate.metricName,
    unit: candidate.unit,
    direction: candidate.direction,
    value: candidate.value,
    date: candidate.date,
    logId: candidate.logId,
  }
}

function accumulateBests(
  sessions: SessionRecord[],
  getGroupKey: (session: SessionRecord, metricId: string) => string | null
): Map<string, BestCandidate> {
  const bestByGroup = new Map<string, BestCandidate>()

  for (const session of sessions) {
    for (const metric of session.metrics) {
      if (!isValidMetricValue(metric.value)) {
        continue
      }

      const groupKey = getGroupKey(session, metric.metricId)
      if (!groupKey) {
        continue
      }

      const candidate: BestCandidate = {
        metricId: metric.metricId,
        metricName: metric.metricName,
        unit: metric.unit,
        direction: metric.direction,
        scenarioId: session.scenarioId,
        scenarioName: session.scenarioName,
        value: metric.value,
        date: session.date,
        logId: session.logId,
      }

      const current = bestByGroup.get(groupKey)
      if (
        !current ||
        isBetterPerformance(candidate, current, candidate.direction)
      ) {
        bestByGroup.set(groupKey, candidate)
      }
    }
  }

  return bestByGroup
}

/**
 * Compute habit-wide personal bests from normalized session records.
 */
export function computePersonalBests(sessions: SessionRecord[]): PersonalBest[] {
  return Array.from(
    accumulateBests(sessions, (_session, metricId) => metricId).values()
  )
    .map(toPersonalBest)
    .sort((a, b) => a.metricName.localeCompare(b.metricName))
}

/**
 * Compute personal bests per scenario and metric from normalized session records.
 */
export function computeScenarioPersonalBests(
  sessions: SessionRecord[]
): ScenarioPersonalBest[] {
  return Array.from(
    accumulateBests(sessions, (session, metricId) => {
      if (!session.scenarioId || !session.scenarioName) {
        return null
      }

      return `${session.scenarioId}:${metricId}`
    }).values()
  )
    .map(toScenarioPersonalBest)
    .sort((a, b) => {
      const scenarioCompare = a.scenarioName.localeCompare(b.scenarioName)
      if (scenarioCompare !== 0) {
        return scenarioCompare
      }

      return a.metricName.localeCompare(b.metricName)
    })
}

/** Group scenario personal bests by scenario for display. */
export function groupScenarioPersonalBests(
  bests: ScenarioPersonalBest[]
): ScenarioPersonalBestGroup[] {
  const groups = new Map<string, ScenarioPersonalBestGroup>()

  for (const best of bests) {
    const existing = groups.get(best.scenarioId)
    if (existing) {
      existing.bests.push(best)
      continue
    }

    groups.set(best.scenarioId, {
      scenarioId: best.scenarioId,
      scenarioName: best.scenarioName,
      bests: [best],
    })
  }

  return Array.from(groups.values()).sort((a, b) =>
    a.scenarioName.localeCompare(b.scenarioName)
  )
}

type FormattedBest = {
  unit: string | null
  value: number
}

/** Format a personal best value with its metric unit for display. */
export function formatPersonalBestValue(best: FormattedBest): string {
  if (best.unit === '%') {
    return `${best.value}%`
  }

  if (best.unit) {
    return `${best.value} ${best.unit}`
  }

  return String(best.value)
}
