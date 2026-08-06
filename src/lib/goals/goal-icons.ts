/** Presentation-only icons for goal list rows (not stored in domain). */
export const GOAL_PRESENTATION_ICONS = ['📚', '🏃', '💼', '🎯', '💧', '🧠'] as const

export function getGoalPresentationIcon(index: number): string {
  return GOAL_PRESENTATION_ICONS[index % GOAL_PRESENTATION_ICONS.length] ?? '•'
}
