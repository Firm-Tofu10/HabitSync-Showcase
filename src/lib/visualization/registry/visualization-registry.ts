import type { ActivityArchetypeId } from '@/lib/archetypes'

import type {
  VisualizationBundle,
  VisualizationProvider,
} from '../types/provider'

/**
 * Registry of visualization providers keyed by archetype.
 *
 * Mirrors the coaching-engine registration pattern: each archetype registers a
 * provider that knows how to translate its analytics into visualization models.
 * The registry itself contains no analytics logic.
 */
export class VisualizationRegistry {
  private readonly providers = new Map<
    ActivityArchetypeId,
    VisualizationProvider<unknown>
  >()

  /** Register (or replace) the provider for an archetype. */
  register<TContext>(provider: VisualizationProvider<TContext>): void {
    this.providers.set(
      provider.archetypeId,
      provider as unknown as VisualizationProvider<unknown>
    )
  }

  /** True when a provider is registered for the archetype. */
  has(archetypeId: ActivityArchetypeId): boolean {
    return this.providers.has(archetypeId)
  }

  /** Get the provider for an archetype, or undefined. */
  get(
    archetypeId: ActivityArchetypeId
  ): VisualizationProvider<unknown> | undefined {
    return this.providers.get(archetypeId)
  }

  /** All registered archetype ids. */
  registeredArchetypes(): ActivityArchetypeId[] {
    return [...this.providers.keys()]
  }

  /**
   * Build a visualization bundle for an archetype using its registered
   * provider. Returns null when no provider is registered.
   *
   * The `context` is the archetype-specific analytics context; type safety is
   * enforced at the call site via the provider's own context type.
   */
  buildFor(
    archetypeId: ActivityArchetypeId,
    context: unknown
  ): VisualizationBundle | null {
    const provider = this.providers.get(archetypeId)
    return provider ? provider.build(context) : null
  }

  /** Remove all providers (primarily for tests). */
  clear(): void {
    this.providers.clear()
  }
}

/** Shared singleton registry used across the app. */
export const visualizationRegistry = new VisualizationRegistry()
