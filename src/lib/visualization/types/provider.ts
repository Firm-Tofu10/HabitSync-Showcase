import type { ActivityArchetypeId } from '@/lib/archetypes'

import type { VisualizationModel } from '../models'

/**
 * A bundle of visualization models produced for one archetype/habit.
 * This is the canonical hand-off from the visualization layer to the UI.
 */
export interface VisualizationBundle {
  archetypeId: ActivityArchetypeId
  /** Ordered visualization models ready for rendering. */
  models: VisualizationModel[]
  /** ISO timestamp for provenance/debugging (optional). */
  generatedAt?: string
}

/**
 * A visualization provider translates an archetype's analytics context into a
 * `VisualizationBundle`. Providers are pure: they receive already-computed
 * analytics (never raw DB access) and reuse the translation layer.
 *
 * @typeParam TContext - archetype-specific analytics context shape.
 */
export interface VisualizationProvider<TContext = unknown> {
  archetypeId: ActivityArchetypeId
  /** Human-readable label for diagnostics. */
  label: string
  /** Build the visualization bundle from an analytics context. */
  build(context: TContext): VisualizationBundle
}
