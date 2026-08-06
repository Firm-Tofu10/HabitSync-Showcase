import type { DailyCoachingSummary } from '@/lib/analytics/daily-coaching-summary'
import type { LearningDailyCoachingSummary } from '@/lib/learning/types'
import type { WaterCoachingProfile } from '@/lib/water-intake/types'

import type { ActivityArchetypeId } from './types'

/**
 * Universal coaching output consumed by global dashboard and future AI systems.
 * Single interface — archetype-specific analytics map into this shape.
 */
export type SharedCoachingSummary = {
  archetypeId: ActivityArchetypeId
  primarySummary: string
  state?: string
  stateLabel?: string
  win: string
  concern: string
  focus: string
  wins: string[]
  concerns: string[]
}

function firstOrFallback(items: string[], fallback: string): string {
  return items.find((item) => item.trim().length > 0) ?? fallback
}

export function mapWaterCoachingToShared(
  profile: WaterCoachingProfile
): SharedCoachingSummary {
  const winInsight = profile.insights.find(
    (insight) =>
      insight.type === 'streak_growth' || insight.type === 'improving_consistency'
  )
  const concernInsight = profile.insights.find(
    (insight) =>
      insight.type === 'missed_goal' || insight.type === 'chronic_under_target'
  )

  const wins = winInsight ? [winInsight.message] : []
  const concerns = concernInsight ? [concernInsight.message] : []

  const win = winInsight?.message ?? (
    profile.state === 'EXCELLENT' || profile.state === 'ON_TRACK'
      ? profile.summary
      : 'Log water today to rebuild momentum.'
  )

  const concern =
    concernInsight?.message ??
    (profile.state === 'BELOW_TARGET' || profile.state === 'INCONSISTENT'
      ? profile.summary
      : 'No major concerns — keep steady logging.')

  const focus =
    profile.state === 'BELOW_TARGET'
      ? 'Hit at least 80% of your daily goal before evening.'
      : profile.state === 'INCONSISTENT'
        ? 'Set reminders for mid-morning and mid-afternoon logs.'
        : 'Maintain your current hydration rhythm with small, frequent logs.'

  return {
    archetypeId: 'water_intake',
    primarySummary: profile.summary,
    state: profile.state,
    stateLabel: profile.stateLabel,
    win,
    concern,
    focus,
    wins,
    concerns,
  }
}

export function mapLearningCoachingToShared(
  summary: LearningDailyCoachingSummary
): SharedCoachingSummary {
  return {
    archetypeId: 'learning',
    primarySummary: summary.primarySummary,
    state: summary.state,
    stateLabel: summary.stateLabel,
    win: firstOrFallback(summary.wins, 'Keep showing up — consistency compounds.'),
    concern: firstOrFallback(summary.concerns, 'No major blockers detected this week.'),
    focus: summary.suggestedFocus,
    wins: summary.wins,
    concerns: summary.concerns,
  }
}

export function mapAimCoachingToShared(
  summary: DailyCoachingSummary,
  stateLabel?: string
): SharedCoachingSummary {
  return {
    archetypeId: 'aim_training',
    primarySummary: summary.primarySummary,
    stateLabel: stateLabel ?? 'Training',
    win: firstOrFallback(summary.todaysWins, 'Solid foundation — keep executing the plan.'),
    concern: firstOrFallback(
      summary.todaysConcerns,
      'No urgent regressions flagged today.'
    ),
    focus: summary.recommendedFocus,
    wins: summary.todaysWins,
    concerns: summary.todaysConcerns,
  }
}

/** Normalize any archetype coaching bundle into the shared interface. */
export function toSharedCoachingSummary(
  archetypeId: ActivityArchetypeId,
  coaching:
    | WaterCoachingProfile
    | LearningDailyCoachingSummary
    | DailyCoachingSummary
    | SharedCoachingSummary,
  options?: { stateLabel?: string }
): SharedCoachingSummary {
  if ('win' in coaching && 'concern' in coaching && 'focus' in coaching) {
    return coaching
  }

  switch (archetypeId) {
    case 'water_intake':
      return mapWaterCoachingToShared(coaching as WaterCoachingProfile)
    case 'learning':
      return mapLearningCoachingToShared(coaching as LearningDailyCoachingSummary)
    case 'aim_training':
      return mapAimCoachingToShared(coaching as DailyCoachingSummary, options?.stateLabel)
    default:
      return {
        archetypeId,
        primarySummary: 'Coaching unavailable for this archetype.',
        win: 'Continue logging activity.',
        concern: 'Insufficient data for personalized coaching.',
        focus: 'Build a consistent logging habit.',
        wins: [],
        concerns: [],
      }
  }
}
