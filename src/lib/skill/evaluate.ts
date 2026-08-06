import type { TrendDirection } from '@/lib/analytics/types'

import {
  aggregateCapabilityFromEvents,
  filterDisplayableAggregates,
} from './aggregate'
import { buildSkillEvidence } from './evidence'
import {
  resolveAggregateConfidence,
  resolveDominantCategory,
  resolveSkillBalance,
} from './balance'
import { computeSkillRating } from './rating'
import {
  SKILL_ENGINE_VERSION,
  type CategoryFormPercentInput,
  type CategorySkillRecord,
  type CategoryTrendInput,
  type HabitSkillSignals,
  type SkillEvaluationContext,
  type SkillResult,
} from './types'

function formPercentByCategory(
  inputs: CategoryFormPercentInput[] | undefined
): Map<string, number | null> {
  const map = new Map<string, number | null>()
  for (const input of inputs ?? []) {
    map.set(input.category, input.currentFormPercent)
  }
  return map
}

function trendByCategory(
  inputs: CategoryTrendInput[] | undefined
): Map<string, TrendDirection> {
  const map = new Map<string, TrendDirection>()
  for (const input of inputs ?? []) {
    map.set(input.category, input.trendDirection)
  }
  return map
}

function buildCategorySkillRecord(input: {
  aggregate: ReturnType<typeof aggregateCapabilityFromEvents>[number]
  currentFormPercent: number | null
  trendDirection: TrendDirection | null
}): CategorySkillRecord {
  const rating = computeSkillRating({
    historicalPercent: input.aggregate.historicalPercent,
    currentFormPercent: input.currentFormPercent,
    weightedSessions: input.aggregate.weightedSessions,
  })

  return {
    category: input.aggregate.category,
    metricId: input.aggregate.metricId,
    metricName: input.aggregate.metricName,
    unit: input.aggregate.unit,
    direction: input.aggregate.direction,
    skillRating: rating?.score ?? null,
    confidence: rating?.confidence ?? 0,
    components: rating?.components ?? {
      historical: input.aggregate.historicalPercent ?? 0,
      currentForm: input.currentFormPercent ?? 0,
      confidence: 0,
    },
    weightedSessions: input.aggregate.weightedSessions,
    weightedAverage: input.aggregate.weightedAverage,
    bestValue: input.aggregate.bestValue,
    historicalPercent: input.aggregate.historicalPercent,
    currentFormPercent: input.currentFormPercent,
    sampleCount: input.aggregate.sampleCount,
    trendDirection: input.trendDirection,
  }
}

/**
 * Deterministic Skill Engine — long-term capability evaluation.
 * Spec: docs/architecture/system-specifications/skill.md
 */
export function evaluateSkill(
  context: SkillEvaluationContext,
  signals: HabitSkillSignals
): SkillResult {
  const formPercents = formPercentByCategory(signals.categoryFormPercents)
  const trends = trendByCategory(signals.categoryTrends)

  const aggregates = filterDisplayableAggregates(
    aggregateCapabilityFromEvents(signals.capabilityEvents)
  )

  const records: CategorySkillRecord[] = aggregates.map((aggregate) =>
    buildCategorySkillRecord({
      aggregate,
      currentFormPercent: formPercents.get(aggregate.category) ?? null,
      trendDirection: trends.get(aggregate.category) ?? null,
    })
  )

  const evidence = buildSkillEvidence({
    records,
    referenceDate: context.referenceDate,
    archetypeId: context.archetypeId,
  })

  return {
    habitId: context.habitId,
    archetypeId: context.archetypeId,
    referenceDate: context.referenceDate,
    records,
    dominantCategory: resolveDominantCategory(records),
    balance: resolveSkillBalance(records),
    confidence: resolveAggregateConfidence(records),
    evidence,
    engineVersion: SKILL_ENGINE_VERSION,
  }
}

export function emptySkillResult(context: SkillEvaluationContext): SkillResult {
  return evaluateSkill(context, { capabilityEvents: [] })
}
