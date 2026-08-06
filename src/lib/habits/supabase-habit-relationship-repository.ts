import type { SupabaseClient } from '@supabase/supabase-js'

import type { Database } from '@/lib/database.types'

import { mapHabitRelationshipRowToDomain } from './habit-relationship-persistence'
import type { HabitRelationshipRepository } from './habit-relationship-repository'
import {
  HabitRelationshipDomainError,
  HabitRelationshipNotFoundError,
  validateHabitRelationshipInput,
  type CreateHabitRelationshipInput,
} from './habit-relationship-types'

function isUniqueViolation(error: { code?: string } | null): boolean {
  return error?.code === '23505'
}

export function createSupabaseHabitRelationshipRepository(
  supabase: SupabaseClient<Database>
): HabitRelationshipRepository {
  return {
    async listForUser(userId) {
      const { data, error } = await supabase
        .from('habit_relationships')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: true })

      if (error) {
        throw new HabitRelationshipDomainError(error.message)
      }

      return (data ?? []).map(mapHabitRelationshipRowToDomain)
    },

    async listForHabit(habitId, userId) {
      const { data, error } = await supabase
        .from('habit_relationships')
        .select('*')
        .eq('user_id', userId)
        .or(`source_habit_id.eq.${habitId},target_habit_id.eq.${habitId}`)
        .order('created_at', { ascending: true })

      if (error) {
        throw new HabitRelationshipDomainError(error.message)
      }

      return (data ?? []).map(mapHabitRelationshipRowToDomain)
    },

    async findByEdge(userId, sourceHabitId, targetHabitId, relationshipType) {
      const { data, error } = await supabase
        .from('habit_relationships')
        .select('*')
        .eq('user_id', userId)
        .eq('source_habit_id', sourceHabitId)
        .eq('target_habit_id', targetHabitId)
        .eq('relationship_type', relationshipType)
        .maybeSingle()

      if (error) {
        throw new HabitRelationshipDomainError(error.message)
      }

      return data ? mapHabitRelationshipRowToDomain(data) : null
    },

    async create(input: CreateHabitRelationshipInput) {
      validateHabitRelationshipInput(input)

      const existing = await this.findByEdge(
        input.userId,
        input.sourceHabitId,
        input.targetHabitId,
        input.relationshipType
      )
      if (existing) {
        return existing
      }

      const { data, error } = await supabase
        .from('habit_relationships')
        .insert({
          user_id: input.userId,
          source_habit_id: input.sourceHabitId,
          target_habit_id: input.targetHabitId,
          relationship_type: input.relationshipType,
        })
        .select('*')
        .single()

      if (error) {
        if (isUniqueViolation(error)) {
          const duplicate = await this.findByEdge(
            input.userId,
            input.sourceHabitId,
            input.targetHabitId,
            input.relationshipType
          )
          if (duplicate) {
            return duplicate
          }
        }
        throw new HabitRelationshipDomainError(error.message)
      }

      if (!data) {
        throw new HabitRelationshipDomainError('Failed to create habit relationship')
      }

      return mapHabitRelationshipRowToDomain(data)
    },

    async delete(relationshipId, userId) {
      const { data, error } = await supabase
        .from('habit_relationships')
        .delete()
        .eq('id', relationshipId)
        .eq('user_id', userId)
        .select('id')
        .maybeSingle()

      if (error) {
        throw new HabitRelationshipDomainError(error.message)
      }

      if (!data) {
        throw new HabitRelationshipNotFoundError(relationshipId)
      }
    },
  }
}
