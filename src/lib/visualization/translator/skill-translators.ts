import {
  formatScenarioCategoryLabel,
  isDisplayableScenarioCategory,
} from '@/lib/analytics/classification'
import type { ScenarioCategory } from '@/lib/analytics/classification'
import { formatPerformanceValue } from '@/lib/analytics/current-form'
import {
  compareToBenchmark,
  type BenchmarkComparisonConfig,
  type BenchmarkLookup,
} from '@/lib/analytics-v2'
import type { SkillResult } from '@/lib/skill'
import { SPECIALIZED_SPREAD_THRESHOLD } from '@/lib/skill/balance'

import type {
  SkillProfileBalance,
  SkillProfileEntry,
  SkillProfileModel,
} from '../models/skill-profile'
import type { VisualizationConfidence } from '../types/common'
import { mapTrendDirection } from '../utils/trend'

const CONFIDENCE_MEDIUM_MIN_SESSIONS = 6
const CONFIDENCE_HIGH_MIN_SESSIONS = 15

function confidenceFromWeightedSessions(weightedSessions: number): VisualizationConfidence {
  if (weightedSessions < CONFIDENCE_MEDIUM_MIN_SESSIONS) {
    return 'low'
  }
  if (weightedSessions < CONFIDENCE_HIGH_MIN_SESSIONS) {
    return 'medium'
  }
  return 'high'
}

function aggregateConfidence(entries: SkillProfileEntry[]): VisualizationConfidence {
  if (entries.some((entry) => entry.confidence === 'low')) return 'low'
  if (entries.some((entry) => entry.confidence === 'medium')) return 'medium'
  return entries.length > 0 ? 'high' : 'low'
}

function describeBalance(
  entries: SkillProfileEntry[],
  balance: SkillResult['balance']
): SkillProfileBalance | undefined {
  if (balance) {
    return balance
  }

  const scores = entries
    .map((entry) => entry.score)
    .filter((score): score is number => typeof score === 'number')
  if (scores.length < 2) {
    return undefined
  }
  const spread = Math.max(...scores) - Math.min(...scores)
  return spread >= SPECIALIZED_SPREAD_THRESHOLD ? 'specialized' : 'balanced'
}

function roundToTenth(value: number): string {
  return String(Math.round(value * 10) / 10)
}

export interface SkillProfileBenchmarkOptions {
  archetypeId?: string
  lookup?: BenchmarkLookup
  goalProfileId?: string
  config?: BenchmarkComparisonConfig
}

function withBenchmarks(
  model: SkillProfileModel,
  benchmarks: SkillProfileBenchmarkOptions | undefined,
  fallbackArchetypeId: string | undefined
): SkillProfileModel {
  if (!benchmarks) {
    return model
  }
  const archetypeId = benchmarks.archetypeId ?? fallbackArchetypeId
  if (!archetypeId) {
    return model
  }

  const entries = model.entries.map((entry) => {
    if (entry.score === null) {
      return entry
    }
    const comparison = compareToBenchmark({
      archetypeId,
      category: entry.categoryId,
      rating: entry.score,
      lookup: benchmarks.lookup,
      goalProfileId: benchmarks.goalProfileId,
      config: benchmarks.config,
    })
    if (!comparison) {
      return entry
    }
    return {
      ...entry,
      communityAverage: comparison.populationAverage,
      estimatedPercentile: comparison.estimatedPercentile,
      ratingBand: comparison.ratingBand,
      goalValue: comparison.goalValue,
    }
  })

  return { ...model, entries }
}

function buildSkillProfileFromResult(
  skillResult: SkillResult,
  options: {
    id: string
    title: string
    question: string
    archetypeId?: string
  }
): SkillProfileModel {
  const entries: SkillProfileEntry[] = skillResult.records
    .filter((record) => isDisplayableScenarioCategory(record.category as ScenarioCategory))
    .filter((record) => record.category !== 'mixed')
    .map((record) => ({
      categoryId: record.category,
      label: formatScenarioCategoryLabel(record.category as ScenarioCategory),
      score: record.skillRating,
      confidence: confidenceFromWeightedSessions(record.weightedSessions),
      trend: mapTrendDirection(record.trendDirection),
      metrics: [
        {
          label: 'Skill rating',
          value: record.skillRating !== null ? String(Math.round(record.skillRating)) : '—',
        },
        { label: 'Weighted sessions', value: roundToTenth(record.weightedSessions) },
        {
          label: 'Weighted avg',
          value: formatPerformanceValue(record.weightedAverage, record.unit),
        },
        {
          label: 'Current form',
          value:
            record.currentFormPercent === null
              ? '—'
              : `${Math.round(record.currentFormPercent)}%`,
        },
        {
          label: 'Confidence',
          value: `${record.confidence}%`,
        },
      ],
    }))

  return {
    kind: 'skill_profile',
    id: options.id,
    title: options.title,
    question: options.question,
    archetypeId: options.archetypeId,
    empty: entries.length === 0,
    entries,
    confidence: aggregateConfidence(entries),
    balance: describeBalance(entries, skillResult.balance),
  }
}

/**
 * Build a Skill Profile visualization model from the Skill engine contract.
 * Spec: docs/architecture/system-specifications/skill.md
 */
export function buildSkillProfile(
  skillResult: SkillResult,
  options: {
    id: string
    title: string
    question: string
    archetypeId?: string
    benchmarks?: SkillProfileBenchmarkOptions
  }
): SkillProfileModel {
  return withBenchmarks(
    buildSkillProfileFromResult(skillResult, options),
    options.benchmarks,
    options.archetypeId
  )
}
