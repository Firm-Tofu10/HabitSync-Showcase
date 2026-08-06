import {
  formatScenarioCategoryLabel,
  isDisplayableScenarioCategory,
} from '@/lib/analytics/classification'
import {
  formatSuggestedVolume,
  type CoachingPrescriptionPlan,
} from '@/lib/analytics/coaching-prescription'
import type { FatigueCost } from '@/lib/analytics/coaching-prescription'
import type { CurrentFormOverviewItem } from '@/lib/analytics/current-form'
import {
  formatRecommendationType,
  type PracticeRecommendation,
} from '@/lib/analytics/practice-recommendations'
import type { CategoryTrendSummary } from '@/lib/analytics/types'
import type { WeaknessFinding, WeaknessSeverity } from '@/lib/analytics/weakness-findings'
import { formatPerformanceFormStatusLabel } from '@/lib/presentation/form-status-presentation'

import type { BarSeries } from '../models/bar-series'
import type {
  CategoryHealthEntry,
  CategoryHealthModel,
} from '../models/category-health'
import type {
  RecommendationSnapshot,
  RecommendationSnapshotItem,
} from '../models/recommendation-snapshot'
import type { VisualizationSeverity } from '../types/common'
import { mapTrendDirection } from '../utils/trend'

import { buildBarSeries } from './series-translators'

function severityFromFormStatus(
  formStatus: string | null
): VisualizationSeverity | undefined {
  switch (formStatus) {
    case 'BELOW_BASELINE':
      return 'high'
    case 'RECOVERING':
      return 'medium'
    default:
      return undefined
  }
}

function mapSeverity(severity: WeaknessSeverity): VisualizationSeverity {
  return severity
}

const FATIGUE_COST_LABEL: Record<FatigueCost, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
}

/**
 * Translate current-form overview items into a category-health model.
 * Reuses analytics values (percent of recent peak, form status, trend) and
 * hides non-displayable ('unknown') categories to match the UI convention.
 *
 * `mixed` is also hidden: it is a compatibility bucket, not an actual player
 * skill, so "Current Form by Category" only shows real skills. Genuinely
 * unknown scenarios classify as 'unknown' (already hidden), so this never
 * suppresses meaningful data.
 *
 * Answers: "How am I performing in each category versus my recent best?"
 */
export function buildCategoryHealthModel(
  items: CurrentFormOverviewItem[],
  options: {
    id: string
    title: string
    question: string
    archetypeId?: string
    /** Optional presentation subtitle — does not affect scores. */
    description?: string
  }
): CategoryHealthModel {
  const entries: CategoryHealthEntry[] = items
    .filter((item) => isDisplayableScenarioCategory(item.category) && item.category !== 'mixed')
    .map((item) => ({
      categoryId: item.category,
      label: formatScenarioCategoryLabel(item.category),
      score: item.percentOfRecentPeak,
      status: formatPerformanceFormStatusLabel(item.formStatus),
      trend: mapTrendDirection(item.trendDirection),
      severity: severityFromFormStatus(item.formStatus),
    }))

  return {
    kind: 'category_health',
    id: options.id,
    title: options.title,
    question: options.question,
    description:
      options.description ??
      'Each value is percent of your own recent peak in that category.',
    archetypeId: options.archetypeId,
    empty: entries.length === 0,
    entries,
  }
}

function formatEvidence(
  evidence: { label: string; value: string }[]
): string[] {
  return evidence.map((item) => `${item.label}: ${item.value}`)
}

/**
 * Translate practice recommendations into a recommendation snapshot.
 * Prefer {@link buildWeaknessSnapshotFromPrescription} on Overview when a
 * CoachingResult prescription is available (intent-aware volume/fatigue).
 */
export function buildWeaknessSnapshot(
  recommendations: PracticeRecommendation[],
  options: { id: string; title: string; question: string; archetypeId?: string }
): RecommendationSnapshot {
  const items: RecommendationSnapshotItem[] = recommendations
    .filter((rec) => isDisplayableScenarioCategory(rec.category))
    .map((rec) => {
      const primaryScenario = rec.suggestedScenarios[0]

      return {
        categoryId: rec.category,
        label: formatScenarioCategoryLabel(rec.category),
        headline: rec.reason,
        priority: rec.priority,
        severity: mapSeverity(rec.severity),
        suggestedScenarios: rec.suggestedScenarios,
        evidence: formatEvidence(rec.supportingEvidence),
        primaryScenario,
        benefit: formatRecommendationType(rec.recommendationType),
      }
    })

  return {
    kind: 'recommendation_snapshot',
    id: options.id,
    title: options.title,
    question: options.question,
    archetypeId: options.archetypeId,
    empty: items.length === 0,
    items,
  }
}

/**
 * Build the Overview Weakness Snapshot from the canonical Coaching prescription.
 * Uses intent-translated / readiness-gated volume and fatigue — no catalog re-prescription.
 */
export function buildWeaknessSnapshotFromPrescription(
  plan: CoachingPrescriptionPlan,
  options: { id: string; title: string; question: string; archetypeId?: string }
): RecommendationSnapshot {
  const items: RecommendationSnapshotItem[] = plan.prescribedRecommendations
    .filter((entry) =>
      isDisplayableScenarioCategory(entry.recommendation.category)
    )
    .map((entry) => {
      const rec = entry.recommendation
      const primary = entry.prescriptions[0]
      return {
        categoryId: rec.category,
        label: formatScenarioCategoryLabel(rec.category),
        headline: rec.reason,
        priority: rec.priority,
        severity: mapSeverity(rec.severity),
        suggestedScenarios: rec.suggestedScenarios,
        evidence: formatEvidence(rec.supportingEvidence),
        primaryScenario: primary?.scenario ?? rec.suggestedScenarios[0],
        suggestedRuns: primary ? formatSuggestedVolume(primary) : undefined,
        fatigueCost: primary ? FATIGUE_COST_LABEL[primary.fatigueCost] : undefined,
        benefit: formatRecommendationType(rec.recommendationType),
      }
    })

  return {
    kind: 'recommendation_snapshot',
    id: options.id,
    title: options.title,
    question: options.question,
    archetypeId: options.archetypeId,
    empty: items.length === 0,
    items,
  }
}

/**
 * Translate category trend summaries into a training-distribution bar series
 * using the existing per-category session sample counts. Pure re-shaping of
 * analytics volume — no new aggregation.
 *
 * Answers: "Where am I spending practice time?"
 */
export function buildTrainingDistribution(
  categoryTrends: CategoryTrendSummary[],
  options: { id: string; title: string; question: string; archetypeId?: string }
): BarSeries {
  // Deduplicate by category (a category may appear once per metric).
  const byCategory = new Map<string, number>()
  for (const trend of categoryTrends) {
    if (!isDisplayableScenarioCategory(trend.category)) {
      continue
    }
    const current = byCategory.get(trend.category) ?? 0
    byCategory.set(trend.category, Math.max(current, trend.sessionSampleCount))
  }

  const bars = [...byCategory.entries()].map(([category, sampleCount]) => ({
    label: formatScenarioCategoryLabel(category as CategoryTrendSummary['category']),
    value: sampleCount,
    categoryId: category,
    sublabel: `${sampleCount} sessions`,
  }))

  return buildBarSeries(bars, {
    id: options.id,
    title: options.title,
    question: options.question,
    axisLabel: 'Sessions',
    orientation: 'horizontal',
    archetypeId: options.archetypeId,
  })
}

/**
 * Alternative recommendation snapshot built directly from weakness findings
 * (used when a provider surfaces raw findings rather than recommendations).
 */
export function buildWeaknessSnapshotFromFindings(
  findings: WeaknessFinding[],
  options: { id: string; title: string; question: string; archetypeId?: string }
): RecommendationSnapshot {
  const items: RecommendationSnapshotItem[] = findings
    .filter((finding) => isDisplayableScenarioCategory(finding.category))
    .map((finding) => ({
      categoryId: finding.category,
      label: formatScenarioCategoryLabel(finding.category),
      headline: finding.reasons[0] ?? 'Needs attention',
      priority: finding.priority,
      severity: mapSeverity(finding.severity),
      suggestedScenarios: [],
      evidence: formatEvidence(finding.evidence),
    }))

  return {
    kind: 'recommendation_snapshot',
    id: options.id,
    title: options.title,
    question: options.question,
    archetypeId: options.archetypeId,
    empty: items.length === 0,
    items,
  }
}
