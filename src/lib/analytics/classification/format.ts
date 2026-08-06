import type { ScenarioCategory } from './types'

const CATEGORY_LABELS: Record<Exclude<ScenarioCategory, 'unknown'>, string> = {
  clicking: 'Clicking',
  tracking: 'Tracking',
  switching: 'Switching',
  movement: 'Movement',
  mixed: 'Mixed',
}

/** User-facing categories — unknown is internal-only and never displayed. */
export function isDisplayableScenarioCategory(
  category: ScenarioCategory
): category is Exclude<ScenarioCategory, 'unknown'> {
  return category !== 'unknown'
}

/** Title-case label for a scenario category. Returns empty string for unknown. */
export function formatScenarioCategoryLabel(category: ScenarioCategory): string {
  if (!isDisplayableScenarioCategory(category)) {
    return ''
  }
  return CATEGORY_LABELS[category]
}

/** Muted badge color token per category. */
export function getScenarioCategoryColor(category: ScenarioCategory): string {
  switch (category) {
    case 'clicking':
      return 'var(--accent)'
    case 'tracking':
      return 'var(--success-border)'
    case 'switching':
      return '#8b5cf6'
    case 'movement':
      return '#f59e0b'
    case 'mixed':
      return 'var(--muted-foreground)'
    case 'unknown':
      return 'var(--muted-foreground)'
  }
}
