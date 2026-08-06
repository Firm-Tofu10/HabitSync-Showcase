import type { HabitHealthResult } from '@/lib/health'
import type { RecoveryPhase } from '@/lib/health/types'

export function resolveRecoveryPhase(health: HabitHealthResult): RecoveryPhase {
  const raw = health.evidence.inputsSummary.recoveryPhase
  if (
    raw === 'stable' ||
    raw === 'recovering' ||
    raw === 'disrupted' ||
    raw === 'dormant'
  ) {
    return raw
  }

  switch (health.healthState) {
    case 'CRITICAL':
    case 'DECLINING':
      return 'dormant'
    case 'AT_RISK':
      return 'disrupted'
    case 'STABLE':
      return 'stable'
    case 'THRIVING':
    default:
      return 'stable'
  }
}

export function recoveryPenalty(health: HabitHealthResult): number {
  const phase = resolveRecoveryPhase(health)

  switch (phase) {
    case 'dormant':
      return 25
    case 'disrupted':
      return 15
    case 'recovering':
      return 8
    case 'stable':
    default:
      return 0
  }
}
