import type { KnowledgeConfidenceLevel, MetadataSource } from './types'

/** Default confidence associated with each metadata source (architecture baseline). */
export const SOURCE_BASE_CONFIDENCE: Readonly<
  Record<MetadataSource, KnowledgeConfidenceLevel>
> = {
  measured_correlation: 'very_high',
  scientific_literature: 'very_high',
  community_research: 'high',
  coach_curriculum: 'high',
  platform_catalog: 'medium',
  personal_observation: 'medium',
  user_import: 'medium',
  classification_fallback: 'low',
  unknown: 'very_low',
}

export const KNOWLEDGE_SOURCE_LABELS: Readonly<Record<MetadataSource, string>> = {
  community_research: 'Community research',
  personal_observation: 'Personal observation',
  measured_correlation: 'Measured correlation',
  platform_catalog: 'Platform catalog',
  classification_fallback: 'Classification fallback',
  scientific_literature: 'Scientific literature',
  coach_curriculum: 'Coach curriculum (e.g. Voltaic, Revosect)',
  user_import: 'User import metadata',
  unknown: 'Unknown',
}

/**
 * Research-model knowledge channels (architecture only — no ingestion in Phase 6C).
 */
export const RESEARCH_MODEL_CHANNELS = [
  'community',
  'scientific_literature',
  'coach_curriculum',
  'personal_observation',
  'measured_player_data',
  'machine_learning',
] as const

export type ResearchModelChannel = (typeof RESEARCH_MODEL_CHANNELS)[number]
