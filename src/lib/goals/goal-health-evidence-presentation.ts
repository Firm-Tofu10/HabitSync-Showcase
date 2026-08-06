import { habitHasDashboardActivity } from '@/lib/presentation/dashboard-habit-card'

import type { GoalHabitMemberSummary } from './goal-dashboard'
import {
  resolveGoalMemberEvidence,
  type GoalHealthEvidenceContext,
  type GoalMemberEvidenceCategory,
} from './goal-health-expectation-evidence'

export type GoalHealthStoryTone = 'positive' | 'neutral' | 'attention'

export type GoalHealthStoryLine = {
  habitId: string
  tone: GoalHealthStoryTone
  text: string
}

export type { GoalMemberEvidenceCategory }

export type GoalMemberEvidencePresentation = {
  category: GoalMemberEvidenceCategory
  label: string
  detailLine: string
}

const STORY_TONE_ORDER: Record<GoalHealthStoryTone, number> = {
  positive: 0,
  neutral: 1,
  attention: 2,
}

const CATEGORY_LABELS: Record<GoalMemberEvidenceCategory, string> = {
  healthy: 'Healthy',
  needs_attention: 'Needs Attention',
  building_history: 'Building History',
  retired: 'Retired',
  dormant: 'Dormant',
  recently_active: 'Recently active',
  not_due_yet: 'Not Due',
  neutral: 'Neutral',
  capacity_paused: 'Paused',
}

function categoryToStoryTone(category: GoalMemberEvidenceCategory): GoalHealthStoryTone {
  switch (category) {
    case 'healthy':
      return 'positive'
    case 'needs_attention':
      return 'attention'
    case 'not_due_yet':
    case 'neutral':
    case 'capacity_paused':
    case 'building_history':
    case 'retired':
    case 'dormant':
    case 'recently_active':
    default:
      return 'neutral'
  }
}

function composeMemberStoryLine(
  member: GoalHabitMemberSummary,
  context: GoalHealthEvidenceContext
): GoalHealthStoryLine | null {
  if (!member.isActive) {
    return {
      habitId: member.habitId,
      tone: 'neutral',
      text: `${member.habitName} is currently inactive.`,
    }
  }

  const summary = member.platformSummary
  if (!summary || !habitHasDashboardActivity(summary)) {
    return {
      habitId: member.habitId,
      tone: 'neutral',
      text: `${member.habitName} is still building history.`,
    }
  }

  const evidence = resolveGoalMemberEvidence(member, context)
  return {
    habitId: member.habitId,
    tone: categoryToStoryTone(evidence.category),
    text: evidence.detailLine,
  }
}

/**
 * Evidence-driven Goal Health story lines — presentation only.
 * Uses expectation, completion group, and platform evidence — not raw engine re-evaluation.
 */
export function composeGoalHealthStoryLines(
  members: readonly GoalHabitMemberSummary[],
  context: GoalHealthEvidenceContext = {}
): GoalHealthStoryLine[] {
  return members
    .map((member) => composeMemberStoryLine(member, context))
    .filter((line): line is GoalHealthStoryLine => line !== null)
    .sort((left, right) => STORY_TONE_ORDER[left.tone] - STORY_TONE_ORDER[right.tone])
}

export function presentGoalMemberEvidence(
  member: GoalHabitMemberSummary,
  context: GoalHealthEvidenceContext = {}
): GoalMemberEvidencePresentation {
  const evidence = resolveGoalMemberEvidence(member, context)

  return {
    category: evidence.category,
    label: CATEGORY_LABELS[evidence.category],
    detailLine: evidence.detailLine,
  }
}

export function presentGoalHealthStoryPrefix(tone: GoalHealthStoryTone): string {
  switch (tone) {
    case 'positive':
      return '✓'
    case 'attention':
      return '!'
    case 'neutral':
    default:
      return '•'
  }
}

export type { GoalHealthEvidenceContext } from './goal-health-expectation-evidence'
