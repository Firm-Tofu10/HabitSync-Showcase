import type { SequencingPreference } from '@/lib/analytics/recommendation-translation/types'

import {
  LOW_FATIGUE_ACTIVATION_PRESCRIPTION,
} from './prescription-catalog'
import type { CoachingPrescription, FatigueCost } from './types'

function fatigueRank(cost: FatigueCost): number {
  switch (cost) {
    case 'LOW':
      return 0
    case 'MEDIUM':
      return 1
    case 'HIGH':
      return 2
  }
}

function isHighFatigue(cost: FatigueCost): boolean {
  return cost === 'HIGH'
}

function prescriptionsEqual(
  a: CoachingPrescription,
  b: CoachingPrescription
): boolean {
  return a.scenario === b.scenario && a.category === b.category
}

function findBufferCandidate(
  pool: CoachingPrescription[],
  after: CoachingPrescription
): CoachingPrescription | null {
  const lowOrMedium = pool.filter(
    (item) =>
      !prescriptionsEqual(item, after) &&
      fatigueRank(item.fatigueCost) < fatigueRank('HIGH')
  )

  if (lowOrMedium.length === 0) {
    return null
  }

  return [...lowOrMedium].sort(
    (a, b) => fatigueRank(a.fatigueCost) - fatigueRank(b.fatigueCost)
  )[0]
}

export type SequencePrescriptionsOptions = {
  preference?: SequencingPreference
}

function sortByFatiguePreference(
  prescriptions: CoachingPrescription[]
): CoachingPrescription[] {
  return [...prescriptions].sort(
    (a, b) => fatigueRank(a.fatigueCost) - fatigueRank(b.fatigueCost)
  )
}

/**
 * Order prescriptions so HIGH-fatigue blocks are not placed back-to-back.
 * Inserts a LOW/MEDIUM buffer when needed (Tile Frenzy Mini by default).
 */
export function sequencePrescriptions(
  prescriptions: CoachingPrescription[],
  options: SequencePrescriptionsOptions = {}
): CoachingPrescription[] {
  const preference = options.preference ?? 'default'
  const pool =
    preference === 'prefer_low_fatigue_first'
      ? sortByFatiguePreference(prescriptions)
      : [...prescriptions]

  if (pool.length <= 1) {
    return pool
  }

  if (preference === 'allow_consecutive_high') {
    return pool
  }

  const remaining = [...pool]
  const ordered: CoachingPrescription[] = []

  while (remaining.length > 0) {
    if (ordered.length === 0) {
      ordered.push(remaining.shift()!)
      continue
    }

    const previous = ordered[ordered.length - 1]!
    const needsBuffer =
      isHighFatigue(previous.fatigueCost) &&
      remaining.some((item) => isHighFatigue(item.fatigueCost))

    if (needsBuffer) {
      const bufferFromPool = findBufferCandidate(remaining, previous)
      const buffer = bufferFromPool ?? LOW_FATIGUE_ACTIVATION_PRESCRIPTION

      if (bufferFromPool) {
        remaining.splice(
          remaining.findIndex((item) => prescriptionsEqual(item, bufferFromPool)),
          1
        )
      }

      ordered.push(buffer)
      continue
    }

    const nextIndex = remaining.findIndex(
      (item) =>
        !(isHighFatigue(previous.fatigueCost) && isHighFatigue(item.fatigueCost))
    )

    if (nextIndex === -1) {
      ordered.push(remaining.shift()!)
      continue
    }

    ordered.push(remaining.splice(nextIndex, 1)[0]!)
  }

  return ordered
}

export { fatigueRank, isHighFatigue }
