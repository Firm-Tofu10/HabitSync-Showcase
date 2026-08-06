import type {
  ConsistencyEvidence,
  ConsistencyEvaluationContext,
  ConsistencyResult,
  HabitConsistencySignals,
} from './types'

export function buildConsistencyEvidence(
  context: ConsistencyEvaluationContext,
  signals: HabitConsistencySignals,
  result: Omit<ConsistencyResult, 'evidence'>
): ConsistencyEvidence {
  const activeCount = signals.activeDateKeys?.length ?? signals.performedDateKeys.length
  const canonicalStreak = result.consistencyStreak

  return {
    evaluatedAt: context.referenceDate,
    primaryActiveDayCount: activeCount,
    components: [
      {
        id: 'current_streak',
        labelKey: 'consistency.evidence.current_streak',
        rawValue: result.currentStreak,
        explanation: `Current consecutive active-day streak (Active Streak): ${result.currentStreak} days.`,
      },
      ...(canonicalStreak
        ? [
            {
              id: 'canonical_streak',
              labelKey: 'consistency.evidence.canonical_streak',
              rawValue: canonicalStreak.currentStreak,
              explanation: `Current consecutive successfully-fulfilled expectation windows (${canonicalStreak.frequency}, target ${canonicalStreak.targetCount}): ${canonicalStreak.currentStreak}.`,
            },
          ]
        : []),
      {
        id: 'attendance_7d',
        labelKey: 'consistency.evidence.attendance_7d',
        rawValue: Math.round(result.attendanceRate7d * 100),
        explanation: `7-day attendance rate: ${Math.round(result.attendanceRate7d * 100)}%.`,
      },
      {
        id: 'attendance_30d',
        labelKey: 'consistency.evidence.attendance_30d',
        rawValue: Math.round(result.attendanceRate30d * 100),
        explanation: `30-day attendance rate: ${Math.round(result.attendanceRate30d * 100)}%.`,
      },
      {
        id: 'attendance_90d',
        labelKey: 'consistency.evidence.attendance_90d',
        rawValue: Math.round(result.attendanceRate90d * 100),
        explanation: `90-day attendance rate: ${Math.round(result.attendanceRate90d * 100)}%.`,
      },
      {
        id: 'long_term_consistency',
        labelKey: 'consistency.evidence.long_term_consistency',
        rawValue: result.longTermConsistencyScore,
        explanation: `Long-term consistency blend: ${result.longTermConsistencyScore}/100.`,
      },
    ],
    inputsSummary: {
      performedDayCount: signals.performedDateKeys.length,
      activeDayCount: activeCount,
      referenceDate: context.referenceDate,
      daysPerWeek: context.intendedFrequency.daysPerWeek,
      lastActiveDate: result.lastActiveDate,
      daysSinceLastActive: result.daysSinceLastActive,
      longestGapDays30d: result.longestGapDays30d,
      confidence: result.confidence,
    },
  }
}
