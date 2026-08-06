import type { PerformanceResult } from '@/lib/performance'

export function countFormStatus(
  performance: PerformanceResult,
  status: NonNullable<PerformanceResult['dominantFormStatus']>
): number {
  return performance.overview.filter((item) => item.formStatus === status).length
}
