import { VisualizationRegistry, visualizationRegistry } from '../registry'

import { aimTrainingVisualizationProvider } from './aim-training-provider'
import { learningVisualizationProvider } from './learning-provider'
import { waterIntakeVisualizationProvider } from './water-intake-provider'

/**
 * Register the built-in visualization providers on a registry.
 *
 * Archetypes without a bespoke provider yet (running, weightlifting, reading,
 * custom) simply have no registered provider — `buildFor` returns null and the
 * UI falls back to non-charted views. New archetypes register here.
 */
export function registerDefaultVisualizationProviders(
  registry: VisualizationRegistry = visualizationRegistry
): VisualizationRegistry {
  registry.register(aimTrainingVisualizationProvider)
  registry.register(learningVisualizationProvider)
  registry.register(waterIntakeVisualizationProvider)
  return registry
}

/**
 * Convenience accessor that returns the shared registry with default providers
 * registered. Registration is idempotent (re-registering replaces).
 */
export function getVisualizationRegistryWithDefaults(): VisualizationRegistry {
  return registerDefaultVisualizationProviders(visualizationRegistry)
}
