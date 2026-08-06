import { KOVAAKS_REQUIRED_METRICS } from './metric-map.config'
import { parseKovaaksFile } from './parser'
import type { ImportAdapter } from '../types'

export const kovaaksImportAdapter: ImportAdapter = {
  source: 'kovaaks',
  requiredMetricNames: KOVAAKS_REQUIRED_METRICS,
  parseFile: parseKovaaksFile,
}
