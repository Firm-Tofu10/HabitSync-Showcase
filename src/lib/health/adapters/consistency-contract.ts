import type { ConsistencyResult } from '@/lib/consistency'

import type { ConsistencyRhythmInputs } from '../signals'

/** Maps a Consistency public contract to Health signal rhythm inputs. */
export function rhythmInputsFromConsistency(
  consistency: ConsistencyResult
): ConsistencyRhythmInputs {
  return {
    attendanceRate7d: consistency.attendanceRate7d,
    attendanceRate30d: consistency.attendanceRate30d,
    attendanceRate90d: consistency.attendanceRate90d,
    longTermConsistencyScore: consistency.longTermConsistencyScore,
    daysSinceLastActive: consistency.daysSinceLastActive,
    longestGapDays30d: consistency.longestGapDays30d,
  }
}
