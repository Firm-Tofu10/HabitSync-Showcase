import type { HabitRelationship } from './habit-relationship-types'

export type DashboardRelationshipBadgeKind =
  | 'equivalent'
  | 'alternative_fulfillment'
  | 'portfolio_replacement'
  | 'replaced_by'

export type DashboardRelationshipBadge = {
  kind: DashboardRelationshipBadgeKind
  label: string
}

export function buildHabitNameIndex(
  habits: readonly { id: string; name: string }[]
): Map<string, string> {
  return new Map(habits.map((habit) => [habit.id, habit.name]))
}

export function resolveDashboardRelationshipBadges(
  habitId: string,
  relationships: readonly HabitRelationship[],
  habitNameById: ReadonlyMap<string, string>
): DashboardRelationshipBadge[] {
  const badges: DashboardRelationshipBadge[] = []

  for (const relationship of relationships) {
    if (relationship.sourceHabitId === habitId) {
      if (relationship.relationshipType === 'equivalent') {
        const otherName = habitNameById.get(relationship.targetHabitId)
        badges.push({
          kind: 'equivalent',
          label: otherName ? `Equivalent · ${otherName}` : 'Equivalent',
        })
      }

      if (relationship.relationshipType === 'alternative_fulfillment') {
        const otherName = habitNameById.get(relationship.targetHabitId)
        badges.push({
          kind: 'alternative_fulfillment',
          label: otherName ? `Shared target · ${otherName}` : 'Shared target',
        })
      }

      if (relationship.relationshipType === 'replaces') {
        badges.push({
          kind: 'portfolio_replacement',
          label: 'Portfolio Replacement',
        })
      }
    }

    if (relationship.targetHabitId === habitId) {
      if (relationship.relationshipType === 'equivalent') {
        const otherName = habitNameById.get(relationship.sourceHabitId)
        badges.push({
          kind: 'equivalent',
          label: otherName ? `Equivalent · ${otherName}` : 'Equivalent',
        })
      }

      if (relationship.relationshipType === 'alternative_fulfillment') {
        const otherName = habitNameById.get(relationship.sourceHabitId)
        badges.push({
          kind: 'alternative_fulfillment',
          label: otherName ? `Shared target · ${otherName}` : 'Shared target',
        })
      }

      if (relationship.relationshipType === 'replaces') {
        const replacerName = habitNameById.get(relationship.sourceHabitId)
        badges.push({
          kind: 'replaced_by',
          label: replacerName ? `Replaced by ${replacerName}` : 'Replaced by another habit',
        })
      }
    }
  }

  return dedupeBadges(badges)
}

function dedupeBadges(badges: DashboardRelationshipBadge[]): DashboardRelationshipBadge[] {
  const seen = new Set<string>()
  const result: DashboardRelationshipBadge[] = []

  for (const badge of badges) {
    const key = `${badge.kind}:${badge.label}`
    if (seen.has(key)) {
      continue
    }
    seen.add(key)
    result.push(badge)
  }

  return result
}

export function buildDashboardRelationshipBadgeMap(
  relationships: readonly HabitRelationship[],
  habits: readonly { id: string; name: string }[]
): Map<string, DashboardRelationshipBadge[]> {
  const habitNameById = buildHabitNameIndex(habits)
  const map = new Map<string, DashboardRelationshipBadge[]>()

  for (const habit of habits) {
    const badges = resolveDashboardRelationshipBadges(habit.id, relationships, habitNameById)
    if (badges.length > 0) {
      map.set(habit.id, badges)
    }
  }

  return map
}

export function formatHabitRelationshipTypeLabel(
  relationshipType: HabitRelationship['relationshipType']
): string {
  switch (relationshipType) {
    case 'equivalent':
      return 'Equivalent'
    case 'alternative_fulfillment':
      return 'Linked habits'
    case 'replaces':
      return 'Portfolio Replacement'
    default:
      return relationshipType
  }
}

export function describeHabitRelationship(
  relationship: HabitRelationship,
  habitNameById: ReadonlyMap<string, string>,
  perspectiveHabitId: string
): string {
  const sourceName = habitNameById.get(relationship.sourceHabitId) ?? 'Unknown habit'
  const targetName = habitNameById.get(relationship.targetHabitId) ?? 'Unknown habit'

  switch (relationship.relationshipType) {
    case 'equivalent':
      if (relationship.sourceHabitId === perspectiveHabitId) {
        return `Equivalent to ${targetName}`
      }
      return `Equivalent to ${sourceName}`
    case 'alternative_fulfillment':
      if (relationship.sourceHabitId === perspectiveHabitId) {
        return `Shares weekly target with ${targetName}`
      }
      return `Shares weekly target with ${sourceName}`
    case 'replaces':
      if (relationship.sourceHabitId === perspectiveHabitId) {
        return `Replaces ${targetName}`
      }
      return `Replaced by ${sourceName}`
    default:
      return formatHabitRelationshipTypeLabel(relationship.relationshipType)
  }
}
