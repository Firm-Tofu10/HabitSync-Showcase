import type { ReadinessState } from './types'

export function formatReadinessState(state: ReadinessState): string {
  switch (state) {
    case 'COLD':
      return 'Cold'
    case 'WARMING_UP':
      return 'Warming up'
    case 'READY':
      return 'Ready'
    case 'PEAK':
      return 'Peak'
    case 'FATIGUED':
      return 'Fatigued'
    default:
      return state
  }
}
