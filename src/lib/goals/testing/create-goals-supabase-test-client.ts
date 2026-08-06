import type { SupabaseClient } from '@supabase/supabase-js'

import type { Database } from '@/lib/database.types'

import type { GoalHabitRow, GoalRow } from '../goal-persistence'

type HabitRow = { id: string; user_id: string }

export type GoalsSupabaseTestStore = {
  goals: GoalRow[]
  goalHabits: GoalHabitRow[]
  habits: HabitRow[]
}

function cloneStore(store: GoalsSupabaseTestStore): GoalsSupabaseTestStore {
  return {
    goals: [...store.goals],
    goalHabits: [...store.goalHabits],
    habits: [...store.habits],
  }
}

class QueryError extends Error {
  code?: string

  constructor(message: string, code?: string) {
    super(message)
    this.code = code
  }
}

type Filter = {
  column: string
  op: 'eq' | 'neq'
  value: string | number
}

type Order = {
  column: string
  ascending: boolean
}

class GoalsTableQuery {
  private filters: Filter[] = []
  private orders: Order[] = []
  private operation: 'select' | 'insert' | 'update' | 'delete' | 'upsert' = 'select'
  private payload: Record<string, unknown> | Record<string, unknown>[] | null = null
  private upsertConflict: string | null = null
  private expectSingle = false

  constructor(
    private readonly table: 'goals' | 'goal_habits' | 'habits',
    private readonly store: GoalsSupabaseTestStore
  ) {}

  insert(values: Record<string, unknown> | Record<string, unknown>[]) {
    this.operation = 'insert'
    this.payload = values
    return this
  }

  update(values: Record<string, unknown>) {
    this.operation = 'update'
    this.payload = values
    return this
  }

  upsert(
    values: Record<string, unknown>,
    options?: { onConflict?: string }
  ) {
    this.operation = 'upsert'
    this.payload = values
    this.upsertConflict = options?.onConflict ?? null
    return this
  }

  delete() {
    this.operation = 'delete'
    return this
  }

  select(_columns = '*') {
    if (this.operation === 'select') {
      this.operation = 'select'
    }
    return this
  }

  eq(column: string, value: string | number) {
    this.filters.push({ column, op: 'eq', value })
    return this
  }

  neq(column: string, value: string | number) {
    this.filters.push({ column, op: 'neq', value })
    return this
  }

  order(column: string, options?: { ascending?: boolean }) {
    this.orders.push({ column, ascending: options?.ascending ?? true })
    return this
  }

  single() {
    this.expectSingle = true
    return this
  }

  maybeSingle() {
    this.expectSingle = true
    return this
  }

  then<TResult1 = { data: unknown; error: QueryError | null }, TResult2 = never>(
    onfulfilled?: ((value: { data: unknown; error: QueryError | null }) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ) {
    return Promise.resolve(this.execute()).then(onfulfilled, onrejected)
  }

  private execute(): { data: unknown; error: QueryError | null } {
    try {
      switch (this.operation) {
        case 'insert':
          return this.runInsert()
        case 'update':
          return this.runUpdate()
        case 'upsert':
          return this.runUpsert()
        case 'delete':
          return this.runDelete()
        default:
          return this.runSelect()
      }
    } catch (error) {
      return {
        data: null,
        error: error instanceof QueryError ? error : new QueryError(String(error)),
      }
    }
  }

  private runInsert() {
    const rows = Array.isArray(this.payload) ? this.payload : [this.payload ?? {}]

    if (this.table === 'goals') {
      const inserted = rows.map((row) => {
        const goal: GoalRow = {
          id: String(row.id ?? crypto.randomUUID()),
          user_id: String(row.user_id),
          title: String(row.title),
          description: (row.description as string | null) ?? null,
          status: String(row.status ?? 'active'),
          display_order: Number(row.display_order ?? 0),
          created_at: String(row.created_at ?? new Date().toISOString()),
          completed_at: (row.completed_at as string | null) ?? null,
          archived_at: (row.archived_at as string | null) ?? null,
          config: (row.config as GoalRow['config']) ?? {},
        }
        this.store.goals.push(goal)
        return goal
      })
      return this.finalize(inserted[0])
    }

    if (this.table === 'goal_habits') {
      const inserted = rows.map((row) => this.insertGoalHabit(row))
      return this.finalize(inserted[0])
    }

    throw new QueryError(`Insert not supported for table ${this.table}`)
  }

  private runUpsert() {
    const row = this.payload as Record<string, unknown>
    if (this.table !== 'goal_habits') {
      throw new QueryError(`Upsert not supported for table ${this.table}`)
    }

    const habitId = String(row.habit_id)
    const existingIndex = this.store.goalHabits.findIndex((link) => link.habit_id === habitId)

    if (existingIndex >= 0) {
      const existing = this.store.goalHabits[existingIndex]
      const updated: GoalHabitRow = {
        goal_id: String(row.goal_id),
        habit_id: habitId,
        associated_at: String(row.associated_at ?? existing.associated_at),
      }
      this.store.goalHabits[existingIndex] = updated
      return this.finalize(updated)
    }

    try {
      const inserted = this.insertGoalHabit(row)
      return this.finalize(inserted)
    } catch (error) {
      return {
        data: null,
        error: error instanceof QueryError ? error : new QueryError(String(error)),
      }
    }
  }

  private insertGoalHabit(row: Record<string, unknown>): GoalHabitRow {
    const link: GoalHabitRow = {
      goal_id: String(row.goal_id),
      habit_id: String(row.habit_id),
      associated_at: String(row.associated_at ?? new Date().toISOString()),
    }

    if (this.store.goalHabits.some((item) => item.habit_id === link.habit_id)) {
      throw new QueryError('duplicate key value violates unique constraint', '23505')
    }

    this.store.goalHabits.push(link)
    return link
  }

  private runUpdate() {
    const rows = this.getFilteredRows() as GoalRow[]
    if (rows.length === 0) {
      return { data: null, error: new QueryError('Row not found') }
    }

    const payload = this.payload ?? {}
    const updated = rows.map((row) => {
      const next = { ...row, ...payload } as GoalRow
      const index = this.store.goals.findIndex((goal) => goal.id === row.id)
      if (index >= 0) {
        this.store.goals[index] = next
      }
      return next
    })

    return this.finalize(updated[0])
  }

  private runDelete() {
    if (this.table === 'goal_habits') {
      const before = this.store.goalHabits.length
      this.store.goalHabits = this.store.goalHabits.filter((row) => !this.matches(row))
      if (before === this.store.goalHabits.length) {
        return { data: null, error: null }
      }
      return { data: null, error: null }
    }

    throw new QueryError(`Delete not supported for table ${this.table}`)
  }

  private runSelect() {
    const rows = this.getFilteredRows()
    const sorted = this.applyOrder(rows)
    return this.finalize(this.expectSingle ? sorted[0] ?? null : sorted)
  }

  private getFilteredRows(): unknown[] {
    if (this.table === 'goals') {
      return this.store.goals.filter((row) => this.matches(row))
    }
    if (this.table === 'goal_habits') {
      return this.store.goalHabits.filter((row) => this.matches(row))
    }
    if (this.table === 'habits') {
      return this.store.habits.filter((row) => this.matches(row))
    }
    return []
  }

  private matches(row: Record<string, unknown>): boolean {
    return this.filters.every((filter) => {
      const value = row[filter.column]
      if (filter.op === 'eq') {
        return value === filter.value
      }
      return value !== filter.value
    })
  }

  private applyOrder(rows: unknown[]): unknown[] {
    if (this.orders.length === 0) {
      return rows
    }

    return [...rows].sort((left, right) => {
      for (const order of this.orders) {
        const leftValue = (left as Record<string, unknown>)[order.column]
        const rightValue = (right as Record<string, unknown>)[order.column]
        if (leftValue === rightValue) {
          continue
        }
        if (leftValue === null || leftValue === undefined) {
          return order.ascending ? -1 : 1
        }
        if (rightValue === null || rightValue === undefined) {
          return order.ascending ? 1 : -1
        }
        if (leftValue < rightValue) {
          return order.ascending ? -1 : 1
        }
        return order.ascending ? 1 : -1
      }
      return 0
    })
  }

  private finalize(data: unknown) {
    if (this.expectSingle && (data === null || data === undefined)) {
      return { data: null, error: null }
    }
    return { data, error: null }
  }
}

export function createGoalsSupabaseTestClient(
  store: GoalsSupabaseTestStore
): SupabaseClient<Database> {
  return {
    from(table: string) {
      if (table !== 'goals' && table !== 'goal_habits' && table !== 'habits') {
        throw new Error(`Unsupported table in goals test client: ${table}`)
      }
      return new GoalsTableQuery(table, store) as unknown as ReturnType<SupabaseClient<Database>['from']>
    },
  } as unknown as SupabaseClient<Database>
}

export function createEmptyGoalsSupabaseTestStore(): GoalsSupabaseTestStore {
  return cloneStore({ goals: [], goalHabits: [], habits: [] })
}
