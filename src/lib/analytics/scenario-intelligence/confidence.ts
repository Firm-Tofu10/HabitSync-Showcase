import type {
  ConfidenceField,
  KnowledgeConfidenceLevel,
  MetadataSource,
} from './types'

const CONFIDENCE_RANK: Record<KnowledgeConfidenceLevel, number> = {
  very_low: 0,
  low: 1,
  medium: 2,
  high: 3,
  very_high: 4,
}

export function confidenceRank(level: KnowledgeConfidenceLevel): number {
  return CONFIDENCE_RANK[level]
}

export function maxConfidence(
  a: KnowledgeConfidenceLevel,
  b: KnowledgeConfidenceLevel
): KnowledgeConfidenceLevel {
  return confidenceRank(a) >= confidenceRank(b) ? a : b
}

export function confidenceField<T>(input: {
  value: T
  confidence: KnowledgeConfidenceLevel
  source: MetadataSource
  notes?: string
  revisedAt?: string
}): ConfidenceField<T> {
  return {
    value: input.value,
    confidence: input.confidence,
    source: input.source,
    notes: input.notes,
    revisedAt: input.revisedAt,
  }
}

/**
 * Future: merge observation evidence into an existing field.
 * Phase 6C — raises confidence ceiling only; does not rewrite values.
 */
export function mergeFieldConfidence(
  field: ConfidenceField<unknown>,
  observationConfidence: KnowledgeConfidenceLevel
): ConfidenceField<unknown> {
  return {
    ...field,
    confidence: maxConfidence(field.confidence, observationConfidence),
  }
}

export function overallConfidenceFromFields(
  fields: Array<ConfidenceField<unknown> | undefined>
): KnowledgeConfidenceLevel {
  const levels = fields
    .filter((field): field is ConfidenceField<unknown> => field !== undefined)
    .map((field) => field.confidence)

  if (levels.length === 0) {
    return 'very_low'
  }

  const average =
    levels.reduce((sum, level) => sum + confidenceRank(level), 0) / levels.length

  if (average >= 3.5) return 'very_high'
  if (average >= 2.5) return 'high'
  if (average >= 1.5) return 'medium'
  if (average >= 0.5) return 'low'
  return 'very_low'
}
