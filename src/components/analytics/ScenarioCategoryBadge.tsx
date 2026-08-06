import {
  formatScenarioCategoryLabel,
  getScenarioCategoryColor,
  isDisplayableScenarioCategory,
  resolveScenarioClassification,
} from '@/lib/analytics/classification'

type ScenarioCategoryBadgeProps = {
  scenarioId: string
  scenarioName: string
}

export function ScenarioCategoryBadge({
  scenarioId,
  scenarioName,
}: ScenarioCategoryBadgeProps) {
  const { category } = resolveScenarioClassification({
    scenarioId,
    scenarioName,
  })

  if (!isDisplayableScenarioCategory(category)) {
    return null
  }

  const label = formatScenarioCategoryLabel(category)
  return (
    <span
      aria-label={`Category: ${label}`}
      style={{
        display: 'inline-block',
        fontSize: 10,
        fontWeight: 700,
        letterSpacing: '0.06em',
        color: getScenarioCategoryColor(category),
        marginRight: 8,
        verticalAlign: 'middle',
      }}
    >
      [{label}]
    </span>
  )
}
