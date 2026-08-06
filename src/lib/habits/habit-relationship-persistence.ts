import type { Database } from '@/lib/database.types'

import {
  isHabitRelationshipType,
  type HabitRelationship,
} from './habit-relationship-types'

type HabitRelationshipRow = Database['public']['Tables']['habit_relationships']['Row']

export function mapHabitRelationshipRowToDomain(row: HabitRelationshipRow): HabitRelationship {
  const relationshipType = row.relationship_type
  if (!isHabitRelationshipType(relationshipType)) {
    throw new Error(`Invalid relationship_type in database row: ${relationshipType}`)
  }

  return {
    id: row.id,
    userId: row.user_id,
    sourceHabitId: row.source_habit_id,
    targetHabitId: row.target_habit_id,
    relationshipType,
    createdAt: row.created_at,
  }
}
