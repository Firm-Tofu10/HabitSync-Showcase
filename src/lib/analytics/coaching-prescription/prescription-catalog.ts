import { resolveScenarioClassification } from '@/lib/analytics/classification'
import type { ScenarioCategory } from '@/lib/analytics/classification/types'
import { scenarioClassificationKey } from '@/lib/analytics/classification/normalize'

import { getScenarioFatigueCost } from './fatigue-cost'
import type { CoachingPrescription, FatigueCost } from './types'

type PrescriptionTemplate = {
  suggestedRunsMin: number
  suggestedRunsMax: number
  rationale: string
  fatigueCost?: FatigueCost
}

/** Per-scenario run volume templates. */
const SCENARIO_PRESCRIPTION_TEMPLATES: Readonly<
  Record<string, PrescriptionTemplate>
> = {
  [scenarioClassificationKey('Tile Frenzy Mini')]: {
    suggestedRunsMin: 3,
    suggestedRunsMax: 5,
    rationale: 'Low-fatigue clicking activation — safe for extended warm-up.',
  },
  [scenarioClassificationKey('Clicking Bounce')]: {
    suggestedRunsMin: 3,
    suggestedRunsMax: 5,
    rationale: 'Low-fatigue clicking volume for activation or consolidation.',
  },
  [scenarioClassificationKey('Target Switching 360')]: {
    suggestedRunsMin: 2,
    suggestedRunsMax: 4,
    rationale: 'Moderate switching primer before heavier switch scenarios.',
  },
  [scenarioClassificationKey('iiTzTimmy - Smoothbot Switch Robots')]: {
    suggestedRunsMin: 3,
    suggestedRunsMax: 5,
    rationale: 'Switching activation — allow enough runs to reach peak form.',
  },
  [scenarioClassificationKey('Smooth Tracking')]: {
    suggestedRunsMin: 2,
    suggestedRunsMax: 3,
    rationale: 'High-fatigue tracking — cap runs to limit decline after early peak.',
  },
  [scenarioClassificationKey('Smooth Vertical Tracking')]: {
    suggestedRunsMin: 2,
    suggestedRunsMax: 3,
    rationale: 'High-fatigue vertical tracking — short blocks only.',
  },
  [scenarioClassificationKey('fuglaaXYShortstrafes')]: {
    suggestedRunsMin: 2,
    suggestedRunsMax: 3,
    rationale: 'High-fatigue movement — stop after peak or when scores drop.',
  },
  [scenarioClassificationKey('Movement Clicking Bounce')]: {
    suggestedRunsMin: 2,
    suggestedRunsMax: 3,
    rationale: 'Mixed movement-clicking — moderate volume between movement blocks.',
  },
}

/** Category fallback when a suggested scenario has no explicit template. */
const CATEGORY_PRESCRIPTION_DEFAULTS: Record<
  ScenarioCategory,
  PrescriptionTemplate & { scenario: string }
> = {
  clicking: {
    scenario: 'Tile Frenzy Mini',
    suggestedRunsMin: 3,
    suggestedRunsMax: 5,
    rationale: 'Default clicking prescription — low-fatigue volume.',
  },
  switching: {
    scenario: 'Target Switching 360',
    suggestedRunsMin: 2,
    suggestedRunsMax: 4,
    rationale: 'Default switching prescription — moderate activation volume.',
  },
  tracking: {
    scenario: 'Smooth Tracking',
    suggestedRunsMin: 2,
    suggestedRunsMax: 3,
    rationale: 'Default tracking prescription — high-fatigue, short blocks.',
  },
  movement: {
    scenario: 'fuglaaXYShortstrafes',
    suggestedRunsMin: 2,
    suggestedRunsMax: 3,
    rationale: 'Default movement prescription — high-fatigue, short blocks.',
  },
  mixed: {
    scenario: 'Movement Clicking Bounce',
    suggestedRunsMin: 2,
    suggestedRunsMax: 3,
    rationale: 'Default mixed prescription — moderate volume.',
  },
  unknown: {
    scenario: 'Tile Frenzy Mini',
    suggestedRunsMin: 2,
    suggestedRunsMax: 3,
    rationale: 'Conservative volume for unclassified scenarios.',
  },
}

export function buildPrescriptionForScenario(
  scenarioName: string,
  categoryOverride?: ScenarioCategory
): CoachingPrescription {
  const category =
    categoryOverride ??
    resolveScenarioClassification({
      scenarioId: scenarioName,
      scenarioName,
    }).category

  const template = SCENARIO_PRESCRIPTION_TEMPLATES[scenarioClassificationKey(scenarioName)]
  const fatigueCost = template?.fatigueCost ?? getScenarioFatigueCost(scenarioName)

  if (template) {
    return {
      scenario: scenarioName,
      category,
      fatigueCost,
      suggestedRunsMin: template.suggestedRunsMin,
      suggestedRunsMax: template.suggestedRunsMax,
      rationale: template.rationale,
    }
  }

  const categoryDefault = CATEGORY_PRESCRIPTION_DEFAULTS[category]

  return {
    scenario: scenarioName,
    category,
    fatigueCost,
    suggestedRunsMin: categoryDefault.suggestedRunsMin,
    suggestedRunsMax: categoryDefault.suggestedRunsMax,
    rationale: categoryDefault.rationale,
  }
}

/** Low-fatigue buffer inserted between consecutive high-cost blocks. */
export const LOW_FATIGUE_ACTIVATION_PRESCRIPTION: CoachingPrescription = {
  scenario: 'Tile Frenzy Mini',
  category: 'clicking',
  fatigueCost: 'LOW',
  suggestedRunsMin: 2,
  suggestedRunsMax: 3,
  rationale: 'Low-fatigue activation between high-cost prescription blocks.',
}

export function getCategoryDefaultPrescription(
  category: ScenarioCategory
): CoachingPrescription {
  const defaults = CATEGORY_PRESCRIPTION_DEFAULTS[category]
  return buildPrescriptionForScenario(defaults.scenario, category)
}
