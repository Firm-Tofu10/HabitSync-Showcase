import type {
  PerformanceEvidence,
  PerformanceMetricComponent,
  PerformanceRecord,
  PerformanceResult,
} from './types'

export function computePerformanceConfidence(sampleCount: number): number {
  if (sampleCount >= 20) {
    return 100
  }
  if (sampleCount >= 10) {
    return 80
  }
  if (sampleCount >= 5) {
    return 60
  }
  if (sampleCount >= 2) {
    return 40
  }
  return sampleCount > 0 ? 25 : 10
}

function summarizeRecords(records: PerformanceRecord[]): PerformanceMetricComponent[] {
  return records.slice(0, 8).map((record) => ({
    id: `${record.scopeType}:${record.scopeId}:${record.metricId}`,
    labelKey: `${record.scopeName} · ${record.metricName}`,
    rawValue: record.currentForm,
    explanation:
      record.formStatus !== null
        ? `Form ${record.formStatus}; gap vs recent ${record.gapVsRecentPercent?.toFixed(1) ?? 'n/a'}%`
        : 'Insufficient execution samples for form status',
  }))
}

export function buildPerformanceEvidence(input: {
  records: PerformanceRecord[]
  sampleCount: number
  referenceDate: string
  archetypeId: string
}): PerformanceEvidence {
  const confidence = computePerformanceConfidence(input.sampleCount)

  return {
    evaluatedAt: input.referenceDate,
    sampleCount: input.sampleCount,
    confidence,
    components: summarizeRecords(input.records),
    inputsSummary: {
      archetypeId: input.archetypeId,
      recordCount: input.records.length,
      classifiedRecords: input.records.filter((record) => record.formStatus !== null)
        .length,
    },
  }
}

export function countExecutionSamples(
  result: Pick<PerformanceResult, 'scenarioRecords' | 'categoryRecords' | 'habitRecords'>
): number {
  const datedRecords = [
    ...result.scenarioRecords,
    ...result.categoryRecords,
    ...result.habitRecords,
  ].filter((record) => record.lastUpdated !== null)

  return datedRecords.length
}
