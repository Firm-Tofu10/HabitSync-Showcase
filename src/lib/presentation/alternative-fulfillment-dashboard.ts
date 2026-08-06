import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import type { AlternativeFulfillmentPresentation } from '@/lib/habits/alternative-fulfillment'
import type { AlternativeFulfillmentFocusDetail } from '@/lib/focus/focus-recommendation'
import {
  formatSharedStreakContributionLines,
  type SharedStreakContributionBreakdown,
} from '@/lib/presentation/shared-streak-contribution'
import { PRESENTATION_TERMINOLOGY } from '@/lib/presentation/terminology'

function formatAggregationUnit(
  aggregationType: AlternativeFulfillmentPresentation['aggregationType'],
  count: number
): string {
  switch (aggregationType) {
    case 'minutes':
      return count === 1 ? 'minute' : 'minutes'
    case 'days':
      return count === 1 ? 'day' : 'days'
    case 'sessions':
    default:
      return count === 1 ? 'session' : 'sessions'
  }
}

export function formatAlternativeFulfillmentProgressLabel(
  presentation: Pick<
    AlternativeFulfillmentPresentation,
    'clusterProgress' | 'targetCount' | 'aggregationType'
  >
): string {
  const unit = formatAggregationUnit(presentation.aggregationType, presentation.targetCount)
  return `${presentation.clusterProgress} / ${presentation.targetCount} ${unit}`
}

export function formatAlternativeFulfillmentContributorsLabel(
  contributors: readonly { habitName: string; individualProgress: number }[],
  aggregationType: AlternativeFulfillmentPresentation['aggregationType']
): string {
  return contributors
    .filter((contributor) => contributor.individualProgress > 0)
    .map((contributor) => {
      const unit = formatAggregationUnit(aggregationType, contributor.individualProgress)
      return `${contributor.habitName} ×${contributor.individualProgress}`
    })
    .join(', ')
}

export function formatAlternativeFulfillmentViaLabel(
  contributors: readonly { habitName: string; individualProgress: number }[]
): string {
  const names = contributors
    .filter((contributor) => contributor.individualProgress > 0)
    .map((contributor) => contributor.habitName)

  if (names.length === 0) {
    return ''
  }

  if (names.length === 1) {
    return `via ${names[0]}`
  }

  if (names.length === 2) {
    return `via ${names[0]} + ${names[1]}`
  }

  return `via ${names.slice(0, -1).join(', ')} + ${names.at(-1)}`
}

/**
 * Completed Today / obligation-met line: lead with what satisfied the shared expectation.
 * Example: "Completed via Reading / Audiobooks"
 */
export function formatAlternativeFulfillmentCompletedViaLabel(
  contributors: readonly { habitName: string; individualProgress: number }[]
): string | null {
  const via = formatAlternativeFulfillmentViaLabel(contributors)
  return via ? `Completed ${via}` : null
}

export function resolveAlternativeFulfillmentDashboardLine(
  summary: HabitPlatformSummary
): string | null {
  const presentation = summary.alternativeFulfillment
  if (!presentation) {
    return null
  }

  const progress = formatAlternativeFulfillmentProgressLabel(presentation)
  const via = formatAlternativeFulfillmentViaLabel(presentation.contributors)

  if (presentation.satisfied && via) {
    return `${formatAlternativeFulfillmentCompletedViaLabel(presentation.contributors)} · ${progress}`
  }

  return via ? `${progress} ${via}` : progress
}

export function formatAlternativeFulfillmentFocusDetail(
  detail: AlternativeFulfillmentFocusDetail
): string {
  const contributors = formatAlternativeFulfillmentContributorsLabel(
    detail.contributors.map((contributor) => ({
      habitName: contributor.habitName,
      individualProgress: contributor.count,
    })),
    'sessions'
  )

  return contributors
    ? `${detail.clusterProgress} / ${detail.targetCount} — ${contributors}`
    : `${detail.clusterProgress} / ${detail.targetCount}`
}

export function resolveSharedStreakContribution(
  summary: HabitPlatformSummary
): SharedStreakContributionBreakdown | null {
  return summary.alternativeFulfillment?.streakContribution ?? null
}

/**
 * Presentation section for shared-streak activity composition.
 * Title distinguishes streak duration (periodUnit) from activity counts (activityUnit).
 */
export function formatSharedStreakContributionSection(
  breakdown: SharedStreakContributionBreakdown
): { title: string; lines: string[] } {
  return {
    title: PRESENTATION_TERMINOLOGY.activityDuringThisStreak,
    lines: formatSharedStreakContributionLines(breakdown),
  }
}
