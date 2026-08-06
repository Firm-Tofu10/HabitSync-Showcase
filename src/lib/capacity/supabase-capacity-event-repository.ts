import type { SupabaseClient } from '@supabase/supabase-js'

import type { Database } from '@/lib/database.types'

import {
  mapCapacityEventDomainToInsert,
  mapCapacityEventRowToDomain,
} from './capacity-event-persistence'
import type { CapacityEventRepository } from './capacity-event-repository'
import {
  CapacityEventDomainError,
  CapacityEventNotFoundError,
  validateCapacityEventInput,
  type CreateCapacityEventInput,
  type UpdateCapacityEventInput,
} from './capacity-event-types'

export function createSupabaseCapacityEventRepository(
  supabase: SupabaseClient<Database>
): CapacityEventRepository {
  return {
    async listForUser(userId) {
      const { data, error } = await supabase
        .from('capacity_events')
        .select('*')
        .eq('user_id', userId)
        .order('start_date', { ascending: true })

      if (error) {
        throw new CapacityEventDomainError(error.message)
      }

      return (data ?? []).map(mapCapacityEventRowToDomain)
    },

    async findById(id, userId) {
      const { data, error } = await supabase
        .from('capacity_events')
        .select('*')
        .eq('id', id)
        .eq('user_id', userId)
        .maybeSingle()

      if (error) {
        throw new CapacityEventDomainError(error.message)
      }

      return data ? mapCapacityEventRowToDomain(data) : null
    },

    async create(input: CreateCapacityEventInput) {
      validateCapacityEventInput(input)

      const payload = mapCapacityEventDomainToInsert({
        userId: input.userId,
        type: input.type,
        title: input.title,
        startDate: input.startDate,
        endDate: input.endDate,
        status: 'scheduled',
        notes: input.notes,
        expectationStrategy: input.expectationStrategy,
        affectedHabitIds: input.affectedHabitIds ?? [],
        affectedGoalIds: input.affectedGoalIds ?? [],
        activeHabitIds: input.activeHabitIds ?? [],
        optionalHabitIds: input.optionalHabitIds ?? [],
      })

      const { data, error } = await supabase
        .from('capacity_events')
        .insert(payload)
        .select('*')
        .single()

      if (error) {
        throw new CapacityEventDomainError(error.message)
      }

      if (!data) {
        throw new CapacityEventDomainError('Failed to create capacity event')
      }

      return mapCapacityEventRowToDomain(data)
    },

    async update(id, userId, input: UpdateCapacityEventInput) {
      const existing = await this.findById(id, userId)
      if (!existing) {
        throw new CapacityEventNotFoundError(id)
      }

      const payload: Database['public']['Tables']['capacity_events']['Update'] = {}

      if (input.type !== undefined) {
        payload.type = input.type
      }
      if (input.title !== undefined) {
        payload.title = input.title.trim()
      }
      if (input.startDate !== undefined) {
        payload.start_date = input.startDate
      }
      if (input.endDate !== undefined) {
        payload.end_date = input.endDate
      }
      if (input.status !== undefined) {
        payload.status = input.status
      }
      if (input.notes !== undefined) {
        payload.notes = input.notes
      }
      if (input.expectationStrategy !== undefined) {
        payload.expectation_strategy = input.expectationStrategy
      }
      if (input.affectedHabitIds !== undefined) {
        payload.affected_habit_ids = input.affectedHabitIds
      }
      if (input.affectedGoalIds !== undefined) {
        payload.affected_goal_ids = input.affectedGoalIds
      }
      if (input.activeHabitIds !== undefined) {
        payload.active_habit_ids = input.activeHabitIds
      }
      if (input.optionalHabitIds !== undefined) {
        payload.optional_habit_ids = input.optionalHabitIds
      }
      if (input.completedAt !== undefined) {
        payload.completed_at = input.completedAt
      }

      const { data, error } = await supabase
        .from('capacity_events')
        .update(payload)
        .eq('id', id)
        .eq('user_id', userId)
        .select('*')
        .single()

      if (error) {
        throw new CapacityEventDomainError(error.message)
      }

      if (!data) {
        throw new CapacityEventNotFoundError(id)
      }

      return mapCapacityEventRowToDomain(data)
    },

    async delete(id, userId) {
      const { data, error } = await supabase
        .from('capacity_events')
        .delete()
        .eq('id', id)
        .eq('user_id', userId)
        .select('id')
        .maybeSingle()

      if (error) {
        throw new CapacityEventDomainError(error.message)
      }

      if (!data) {
        throw new CapacityEventNotFoundError(id)
      }
    },
  }
}
