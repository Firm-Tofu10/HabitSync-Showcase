import type { HealthDimension } from '@/lib/health'
import type { ActivityArchetypeId } from './types'

/**
 * Future archetype health dimension mappings — declarations only.
 * Each planned archetype documents how its native signals translate into universal dimensions.
 */
export type FutureArchetypeHealthMapping = {
  archetypeId: ActivityArchetypeId
  name: string
  dimensionMappings: Record<HealthDimension, string>
}

export const FUTURE_ARCHETYPE_HEALTH_MAPPINGS: FutureArchetypeHealthMapping[] = [
  {
    archetypeId: 'running',
    name: 'Running',
    dimensionMappings: {
      consistency: 'Runs per week vs planned schedule',
      momentum: 'Recent pace or distance trend vs baseline',
      followThrough: 'Completing planned runs after a missed session',
      volume: 'Weekly mileage or duration vs target',
      recovery: 'Return to plan after rest days or injury breaks',
    },
  },
  {
    archetypeId: 'weightlifting',
    name: 'Weightlifting',
    dimensionMappings: {
      consistency: 'Training days per week vs program',
      momentum: 'Progressive overload trend on primary lifts',
      followThrough: 'Completing prescribed sets after a deload or skip',
      volume: 'Total sets/reps or tonnage vs weekly target',
      recovery: 'Resuming program after missed sessions or fatigue',
    },
  },
  {
    archetypeId: 'reading',
    name: 'Reading',
    dimensionMappings: {
      consistency: 'Reading days per week',
      momentum: 'Pages or minutes trend vs prior weeks',
      followThrough: 'Returning to daily reading after a gap',
      volume: 'Pages/minutes completed vs weekly goal',
      recovery: 'Restarting habit after breaks without abandoning targets',
    },
  },
  {
    archetypeId: 'custom',
    name: 'Nutrition',
    dimensionMappings: {
      consistency: 'Days logged vs planned tracking days',
      momentum: 'Macro or calorie adherence trend',
      followThrough: 'Meeting targets after an off-plan day',
      volume: 'Meals logged or macro totals vs goals',
      recovery: 'Returning to plan after social meals or travel',
    },
  },
  {
    archetypeId: 'custom',
    name: 'Sleep',
    dimensionMappings: {
      consistency: 'Nights within target window per week',
      momentum: 'Average sleep duration trend',
      followThrough: 'Hitting bedtime target after poor nights',
      volume: 'Total sleep hours vs weekly goal',
      recovery: 'Sleep debt reduction after deficit periods',
    },
  },
]

export type FutureArchetypeHealthIntegration = {
  readonly archetypeId: ActivityArchetypeId
  mapNativeSignalsToHealth(signals: unknown): import('@/lib/health').ArchetypeHealthScore
}

export type FuturePlatformIntegrations = {
  running?: FutureArchetypeHealthIntegration
  weightlifting?: FutureArchetypeHealthIntegration
  reading?: FutureArchetypeHealthIntegration
  nutrition?: FutureArchetypeHealthIntegration
  sleep?: FutureArchetypeHealthIntegration
}
