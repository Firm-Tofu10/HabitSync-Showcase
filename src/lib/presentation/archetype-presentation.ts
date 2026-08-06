import type { ActivityArchetypeId } from '@/lib/archetypes/types'
import { resolveHabitArchetypeId } from '@/lib/navigation/archetype-route-policy'

/** User-visible copy keyed by archetype — presentation only; engines unchanged. */
export const ARCHETYPE_PRESENTATION = {
  learning: {
    intentSelectorLabel: 'Study focus',
    coachingCardTitle: 'Study momentum',
    coachingCardQuestion: 'How is today\'s study going?',
    winConcernTitle: 'Today',
    winConcernQuestion: 'What went well today?',
    winConcernEmptyWins: 'Log study to capture your first win.',
    winConcernEmptyConcerns: 'No study blockers flagged.',
    focusFallback: 'Continue today\'s study.',
    dashboardFormLabel: 'Study Form',
    dashboardFocusLabel: 'Today',
    evaluationPanelTitle: 'Study progress',
    evaluationPanelDescription:
      'Weekly study time, consistency, lesson completion, follow-through, and projects.',
    trendEmpty: 'No study logged yet.',
    distributionEmpty: 'No study blocks recorded yet.',
    snapshotEmpty: 'Log study to see your snapshot.',
    evidenceTrendMetric: 'Study days plotted',
    evidenceTrendRecent: 'Recent study days',
    evidenceBarSessions: 'study blocks',
    historyEmpty: 'Log your first study session.',
    historyEmptyHint: 'Open Overview and log a study block to start building history.',
  },
  water_intake: {
    intentSelectorLabel: 'Hydration focus',
    coachingCardTitle: 'Hydration coaching',
    coachingCardQuestion: 'How is your hydration today?',
    focusFallback: 'Increase hydration.',
    dashboardFormLabel: 'Hydration Form',
    dashboardFocusLabel: 'Today',
    evaluationPanelTitle: 'Hydration progress',
    evaluationPanelDescription:
      'Weekly adherence, goal completion, streak maintenance, and follow-through.',
    trendEmpty: 'No water logged yet.',
    distributionEmpty: 'No intake logs recorded yet.',
    snapshotEmpty: 'Log water to see your hydration snapshot.',
    evidenceTrendMetric: 'Days plotted',
    evidenceTrendRecent: 'Recent intake days',
    historyEmpty: 'Log your first glass of water.',
    historyEmptyHint: 'Log water from Overview to build your history.',
  },
  sleep: {
    intentSelectorLabel: 'Sleep focus',
    coachingCardTitle: 'Sleep logging',
    coachingCardQuestion: 'How did you sleep last night?',
    focusFallback: 'Log your sleep hours.',
    dashboardFormLabel: 'Sleep duration',
    dashboardFocusLabel: 'Last night',
    evaluationPanelTitle: 'Sleep progress',
    evaluationPanelDescription:
      'Average duration, consistency, and routine preservation.',
    trendEmpty: 'No sleep logged yet.',
    distributionEmpty: 'No sleep logs recorded yet.',
    snapshotEmpty: 'Log sleep to see your snapshot.',
    evidenceTrendMetric: 'Nights plotted',
    evidenceTrendRecent: 'Recent sleep logs',
    historyEmpty: 'Log your first night of sleep.',
    historyEmptyHint: 'Log sleep from Overview to build your history.',
  },
  aim_training: {
    intentSelectorLabel: 'Training intent',
    coachingCardTitle: 'Coaching',
    coachingCardQuestion: 'What should I do today?',
    focusFallback: 'Stay consistent.',
    dashboardFormLabel: 'Current Form',
    dashboardFocusLabel: 'Primary focus',
    evaluationPanelTitle: 'Training progress',
    evaluationPanelDescription:
      'Training rhythm (attendance), Current Form (performance), and follow-through. Health Score is separate.',
    snapshotEmpty: 'No performance data yet.',
    trendEmpty: 'No sessions recorded yet.',
    distributionEmpty: 'No samples recorded yet.',
    historyEmpty: 'Import your first KovaaKs session.',
    historyEmptyHint: 'Import a CSV from the Import page, or add a manual session from Overview.',
  },
  custom: {
    intentSelectorLabel: 'Habit focus',
    coachingCardTitle: 'Checkoff coaching',
    coachingCardQuestion: 'Did you follow through today?',
    focusFallback: 'Mark today done when you complete this habit.',
    dashboardFormLabel: 'Form',
    dashboardFocusLabel: 'Today',
    evaluationPanelTitle: 'Checkoff progress',
    evaluationPanelDescription: 'Performed days and weekly rhythm.',
    snapshotEmpty: 'Log a checkoff to see your snapshot.',
    trendEmpty: 'No checkoffs logged yet.',
    distributionEmpty: 'No checkoffs recorded yet.',
    historyEmpty: 'Mark your first performed day.',
    historyEmptyHint: 'Open Overview and log a checkoff to start building history.',
    winConcernEmptyWins: 'Log a checkoff to capture your first win.',
    winConcernEmptyConcerns: 'No blockers flagged.',
  },
} as const satisfies Record<
  'learning' | 'water_intake' | 'sleep' | 'aim_training' | 'custom',
  Record<string, string>
>

export function getArchetypePresentation(
  archetypeId: ActivityArchetypeId | string | null | undefined
) {
  const resolved = resolveHabitArchetypeId(archetypeId)
  if (
    resolved === 'learning' ||
    resolved === 'water_intake' ||
    resolved === 'sleep' ||
    resolved === 'aim_training' ||
    resolved === 'custom'
  ) {
    return ARCHETYPE_PRESENTATION[resolved]
  }
  return ARCHETYPE_PRESENTATION.aim_training
}

export function getSnapshotEmptyMessage(
  archetypeId: ActivityArchetypeId | string | null | undefined
): string {
  return getArchetypePresentation(archetypeId).snapshotEmpty ?? 'No data yet.'
}

export function getTrendEmptyMessage(
  archetypeId: ActivityArchetypeId | string | null | undefined
): string {
  return getArchetypePresentation(archetypeId).trendEmpty ?? 'No data recorded yet.'
}

export function getDistributionEmptyMessage(
  archetypeId: ActivityArchetypeId | string | null | undefined
): string {
  return (
    getArchetypePresentation(archetypeId).distributionEmpty ?? 'No samples recorded yet.'
  )
}

export function getHistoryEmptyMessage(
  archetypeId: ActivityArchetypeId | string | null | undefined
): string {
  const presentation = getArchetypePresentation(archetypeId) as Record<string, string>
  return presentation.historyEmpty ?? 'No history yet.'
}

export function getHistoryEmptyHint(
  archetypeId: ActivityArchetypeId | string | null | undefined
): string | undefined {
  const presentation = getArchetypePresentation(archetypeId) as Record<string, string>
  return presentation.historyEmptyHint
}

export function formatLearningTopicCategory(categoryId: string): string {
  return categoryId
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}
