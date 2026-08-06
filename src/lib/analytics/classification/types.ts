/** Higher-level aim training category for a scenario. */
export type ScenarioCategory =
  | 'clicking'
  | 'tracking'
  | 'switching'
  | 'movement'
  | 'mixed'
  | 'unknown'

/** How a scenario category was determined. */
export type ClassificationSource =
  | 'curated'
  | 'rule'
  | 'user'
  | 'unknown'

/** Resolved category for one scenario (compute-on-read; no DB persistence yet). */
export type ScenarioClassification = {
  scenarioId: string
  scenarioName: string
  category: ScenarioCategory
  source: ClassificationSource
}
