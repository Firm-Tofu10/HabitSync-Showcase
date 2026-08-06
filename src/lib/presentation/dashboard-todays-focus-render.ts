import type {
  FocusPlanningRecommendation,
  FocusRecommendation,
  TodaysFocusPresentation,
} from '@/lib/focus'
import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import { resolveHabitExpectation } from '@/lib/habits/habit-expectation-defaults'
import { isHabitExpectationSatisfied } from '@/lib/presentation/expectation-satisfaction'

export type DashboardTodaysFocusRenderSection =
  | 'remaining'
  | 'completed_today'
  | 'needs_planning'

export type DashboardTodaysFocusRenderItem = {
  habitId: string
  habitName: string
  section: DashboardTodaysFocusRenderSection
  summaryObjectRef: HabitPlatformSummary
  objectIdentityHash: string
  expectationSatisfied: boolean
  evaluationState: string | null
  progressCount: number | null
  targetCount: number | null
  includedReason: string | null
  excludedReason: string | null
  focusScore: number | null
  sourceModule: string
}

export type DashboardTodaysFocusRenderModel = {
  remaining: DashboardTodaysFocusRenderItem[]
  completedToday: DashboardTodaysFocusRenderItem[]
  needsPlanning: DashboardTodaysFocusRenderItem[]
  progress: TodaysFocusPresentation['progress']
}

/** Stable fingerprint for object-identity comparisons across pipeline stages. */
export function hashDashboardSummaryIdentity(summary: HabitPlatformSummary): string {
  const evaluation = summary.habitHealth?.expectationEvaluation
  return [
    summary.habitId,
    summary.habitName,
    evaluation?.state ?? 'none',
    String(evaluation?.progressCount ?? 'none'),
    String(evaluation?.targetCount ?? 'none'),
    summary.habitHealth?.referenceDate ?? 'none',
  ].join('|')
}

function toRenderItem(input: {
  recommendation: FocusRecommendation | FocusPlanningRecommendation
  section: DashboardTodaysFocusRenderSection
  referenceDate: string
  archetypeConfig?: unknown
}): DashboardTodaysFocusRenderItem {
  const { summary } = input.recommendation.navigable
  const evaluation = summary.habitHealth?.expectationEvaluation
  const expectation = resolveHabitExpectation(input.archetypeConfig, summary.habitName)
  const expectationSatisfied = isHabitExpectationSatisfied(summary, input.referenceDate, {
    expectation,
  })

  const includedReason =
    input.section === 'remaining' && 'recommendation' in input.recommendation
      ? input.recommendation.recommendation
      : null

  return {
    habitId: input.recommendation.habitId,
    habitName: summary.habitName,
    section: input.section,
    summaryObjectRef: summary,
    objectIdentityHash: hashDashboardSummaryIdentity(summary),
    expectationSatisfied,
    evaluationState: evaluation?.state ?? null,
    progressCount: evaluation?.progressCount ?? null,
    targetCount: evaluation?.targetCount ?? null,
    includedReason,
    excludedReason: null,
    focusScore: 'priority' in input.recommendation ? input.recommendation.priority : null,
    sourceModule: 'src/lib/focus/focus-engine.ts · composeTodaysFocus',
  }
}

/**
 * Pure render model derived only from Focus Engine output.
 * DashboardTodaysFocusSection must render exactly these items — no filtering.
 */
export function buildDashboardTodaysFocusRenderModel(
  presentation: TodaysFocusPresentation,
  referenceDate: string,
  habitConfigById: ReadonlyMap<string, unknown> = new Map()
): DashboardTodaysFocusRenderModel {
  return {
    remaining: presentation.remaining.map((recommendation) =>
      toRenderItem({
        recommendation,
        section: 'remaining',
        referenceDate,
        archetypeConfig: habitConfigById.get(recommendation.habitId),
      })
    ),
    completedToday: presentation.completedToday.map((recommendation) =>
      toRenderItem({
        recommendation,
        section: 'completed_today',
        referenceDate,
        archetypeConfig: habitConfigById.get(recommendation.habitId),
      })
    ),
    needsPlanning: presentation.needsPlanningNextPeriod.map((recommendation) =>
      toRenderItem({
        recommendation,
        section: 'needs_planning',
        referenceDate,
        archetypeConfig: habitConfigById.get(recommendation.habitId),
      })
    ),
    progress: presentation.progress,
  }
}

export {
  analyzeDashboardFocusPropsIntegrity,
  logDashboardFocusPropsIntegrity,
  verifyDashboardFocusPropsIntegrity,
  type DashboardFocusPropsIntegrityIssue,
  type DashboardFocusPropsIntegrityReport,
} from '@/lib/debug/dashboard-focus-props-integrity'
