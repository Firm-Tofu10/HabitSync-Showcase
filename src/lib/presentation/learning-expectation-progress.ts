import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import type { HabitExpectation } from '@/lib/habits/habit-expectation'
import { resolveHabitExpectation } from '@/lib/habits/habit-expectation-defaults'
import {
  computeExpectationProgressPercent,
  expectationToWeeklyStudyMinutes,
} from '@/lib/habits/habit-expectation-progress'
import {
  resolveExpectationUnitPresentation,
  type ExpectationUnitKind,
} from '@/lib/habits/expectation-units'
import { isWeeklyMinuteExpectation } from '@/lib/health/expectation-health'
import { PRESENTATION_TERMINOLOGY } from '@/lib/presentation/terminology'

export type LearningExpectationProgressPresentation = {
  unitKind: ExpectationUnitKind
  /** e.g. "5 sessions" or "120 minutes" */
  weeklyGoalFormatted: string
  progressActual: number
  progressTarget: number
  /** Unclamped percentage — may exceed 100 when over target. */
  percent: number
  percentLabel: string
  ratioLabel: string
  weeklyStudyMinutes: number
  studyDaysThisWeek: number
  heroSublabel: string
}

/**
 * Learning Overview expectation progress — consumes Health evaluation when present,
 * otherwise the same unit contract as Settings (`resolveExpectationUnitPresentation`
 * / `isWeeklyMinuteExpectation`).
 *
 * Contract:
 * - Weekly minute expectations (`targetCount >= 15`) → duration progress
 * - Weekly session expectations → study-day progress
 */
export function presentLearningExpectationProgress(input: {
  habitName: string
  archetypeConfig: unknown
  weeklyStudyMinutes: number
  studyDaysThisWeek: number
  expectationEvaluation?: NonNullable<
    HabitPlatformSummary['habitHealth']
  >['expectationEvaluation'] | null
}): LearningExpectationProgressPresentation {
  const expectation = resolveHabitExpectation(input.archetypeConfig, input.habitName)
  const unitPresentation = resolveExpectationUnitPresentation({
    habitName: input.habitName,
    archetypeId: 'learning',
    archetypeConfig: input.archetypeConfig,
  })

  const evaluation = input.expectationEvaluation
  if (evaluation && evaluation.targetCount > 0) {
    return buildPresentation({
      unitKind: unitPresentation.unitKind,
      weeklyGoalFormatted: unitPresentation.formattedTarget,
      progressActual: evaluation.progressCount,
      progressTarget: evaluation.targetCount,
      ratioLabel: evaluation.progressLabel,
      weeklyStudyMinutes: input.weeklyStudyMinutes,
      studyDaysThisWeek: input.studyDaysThisWeek,
    })
  }

  return buildPresentationFromExpectation({
    expectation,
    unitKind: unitPresentation.unitKind,
    weeklyGoalFormatted: unitPresentation.formattedTarget,
    weeklyStudyMinutes: input.weeklyStudyMinutes,
    studyDaysThisWeek: input.studyDaysThisWeek,
  })
}

function buildPresentationFromExpectation(input: {
  expectation: HabitExpectation
  unitKind: ExpectationUnitKind
  weeklyGoalFormatted: string
  weeklyStudyMinutes: number
  studyDaysThisWeek: number
}): LearningExpectationProgressPresentation {
  if (isWeeklyMinuteExpectation(input.expectation, 'learning')) {
    const target = expectationToWeeklyStudyMinutes(input.expectation)
    return buildPresentation({
      unitKind: 'minutes',
      weeklyGoalFormatted: input.weeklyGoalFormatted,
      progressActual: input.weeklyStudyMinutes,
      progressTarget: target,
      ratioLabel: `${input.weeklyStudyMinutes} / ${target} min`,
      weeklyStudyMinutes: input.weeklyStudyMinutes,
      studyDaysThisWeek: input.studyDaysThisWeek,
    })
  }

  const target = input.expectation.targetCount
  return buildPresentation({
    unitKind: input.unitKind,
    weeklyGoalFormatted: input.weeklyGoalFormatted,
    progressActual: input.studyDaysThisWeek,
    progressTarget: target,
    ratioLabel: `${input.studyDaysThisWeek} / ${target} sessions`,
    weeklyStudyMinutes: input.weeklyStudyMinutes,
    studyDaysThisWeek: input.studyDaysThisWeek,
  })
}

function buildPresentation(input: {
  unitKind: ExpectationUnitKind
  weeklyGoalFormatted: string
  progressActual: number
  progressTarget: number
  ratioLabel: string
  weeklyStudyMinutes: number
  studyDaysThisWeek: number
}): LearningExpectationProgressPresentation {
  const percent = computeExpectationProgressPercent(input.progressActual, input.progressTarget)

  return {
    unitKind: input.unitKind,
    weeklyGoalFormatted: input.weeklyGoalFormatted,
    progressActual: input.progressActual,
    progressTarget: input.progressTarget,
    percent,
    percentLabel: `${percent}%`,
    ratioLabel: input.ratioLabel,
    weeklyStudyMinutes: input.weeklyStudyMinutes,
    studyDaysThisWeek: input.studyDaysThisWeek,
    heroSublabel: [
      `${input.weeklyStudyMinutes} min this week`,
      `${input.studyDaysThisWeek} study days`,
      `${PRESENTATION_TERMINOLOGY.weeklyGoal}: ${input.weeklyGoalFormatted}`,
      `${percent}% of weekly goal`,
    ].join(' · '),
  }
}
