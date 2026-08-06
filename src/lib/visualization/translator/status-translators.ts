import type { ReadinessProfile } from '@/lib/training-intent'

import type {
  PerformanceSnapshot,
  PerformanceSnapshotMetric,
} from '../models/performance-snapshot'
import type { ReadinessSnapshot } from '../models/readiness-snapshot'
import { mapConfidence } from '../utils/trend'

/**
 * Assemble a performance snapshot from pre-summarized metrics. The caller maps
 * archetype analytics (current form, evaluation, snapshot) into display rows;
 * this constructor does no calculation.
 *
 * Answers: "How am I performing right now?"
 */
export function buildPerformanceSnapshot(
  metrics: PerformanceSnapshotMetric[],
  options: {
    id: string
    title: string
    question: string
    headlineValue?: string
    headlineLabel?: string
    archetypeId?: string
  }
): PerformanceSnapshot {
  return {
    kind: 'performance_snapshot',
    id: options.id,
    title: options.title,
    question: options.question,
    archetypeId: options.archetypeId,
    empty: metrics.length === 0 && !options.headlineValue,
    headlineValue: options.headlineValue,
    headlineLabel: options.headlineLabel,
    metrics,
  }
}

/**
 * Translate a readiness profile into a readiness snapshot for display.
 * Reuses the analytics state, score, confidence, and evidence verbatim.
 *
 * Answers: "Am I ready to perform?"
 */
export function buildReadinessSnapshot(
  profile: ReadinessProfile | null | undefined,
  options: {
    id: string
    title: string
    question: string
    scoreMax?: number
    archetypeId?: string
  }
): ReadinessSnapshot {
  const scoreMax = options.scoreMax ?? 100

  if (!profile) {
    return {
      kind: 'readiness_snapshot',
      id: options.id,
      title: options.title,
      question: options.question,
      archetypeId: options.archetypeId,
      empty: true,
      state: 'UNKNOWN',
      score: 0,
      confidence: 'low',
      evidence: [],
      gauge: { min: 0, max: scoreMax, value: 0 },
    }
  }

  return {
    kind: 'readiness_snapshot',
    id: options.id,
    title: options.title,
    question: options.question,
    archetypeId: options.archetypeId,
    empty: false,
    state: profile.state,
    score: profile.score,
    confidence: mapConfidence(profile.confidence),
    evidence: profile.evidence,
    gauge: { min: 0, max: scoreMax, value: profile.score },
  }
}
