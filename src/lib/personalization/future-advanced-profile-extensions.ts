/**
 * Future advanced profile field consumption — documentation interfaces only.
 * No calculations are wired in Phase 5.5.1.
 */

import type { PersonalizationInputs } from './types'

export type AdvancedProfileFieldConsumption = {
  field: keyof Pick<
    PersonalizationInputs,
    | 'bodyFatPercent'
    | 'leanMass'
    | 'altitude'
    | 'climate'
    | 'humidity'
    | 'averageWorkoutDurationMinutes'
  >
  archetype: string
  futureUse: string
}

export const FUTURE_ADVANCED_PROFILE_CONSUMPTION: AdvancedProfileFieldConsumption[] = [
  {
    field: 'bodyFatPercent',
    archetype: 'Nutrition',
    futureUse: 'Adjust calorie and macro targets beyond weight-only estimates.',
  },
  {
    field: 'leanMass',
    archetype: 'Weightlifting',
    futureUse: 'Scale training volume and protein targets from lean body mass.',
  },
  {
    field: 'altitude',
    archetype: 'Running',
    futureUse: 'Modify aerobic training zones and hydration offsets at elevation.',
  },
  {
    field: 'climate',
    archetype: 'Water Intake',
    futureUse: 'Apply climate bonus to daily hydration targets (hot/humid environments).',
  },
  {
    field: 'humidity',
    archetype: 'Water Intake',
    futureUse: 'Fine-tune fluid replacement recommendations in dry vs humid climates.',
  },
  {
    field: 'averageWorkoutDurationMinutes',
    archetype: 'Sleep',
    futureUse: 'Recommend recovery sleep windows based on daily training load.',
  },
  {
    field: 'averageWorkoutDurationMinutes',
    archetype: 'Nutrition',
    futureUse: 'Distribute intra-workout fueling and post-session refeed timing.',
  },
  {
    field: 'bodyFatPercent',
    archetype: 'Weightlifting',
    futureUse: 'Inform cut/bulk phase recommendations alongside lean mass trends.',
  },
  {
    field: 'altitude',
    archetype: 'Water Intake',
    futureUse: 'Increase baseline hydration at higher elevations.',
  },
  {
    field: 'climate',
    archetype: 'Sleep',
    futureUse: 'Adjust bedtime cooling and recovery guidance for hot climates.',
  },
]

export type AdvancedProfileConsumerIntegration = {
  readonly consumerId: string
  readonly supportedFields: Array<keyof PersonalizationInputs>
  describeFutureUsage(inputs: PersonalizationInputs): string[]
}

export type FutureAdvancedProfileIntegrations = {
  waterIntake?: AdvancedProfileConsumerIntegration
  weightlifting?: AdvancedProfileConsumerIntegration
  running?: AdvancedProfileConsumerIntegration
  nutrition?: AdvancedProfileConsumerIntegration
  sleep?: AdvancedProfileConsumerIntegration
}
