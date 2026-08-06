import { vi } from 'vitest'

import type { Database } from '@/lib/database.types'

type MetricRef = {
  id: string
  name: string
  unit: string | null
  direction: string | null
}

export type ValidationLogRow = {
  id: string
  date: string
  session_timestamp: string | null
  created_at: string
  source: string
  accuracy: number | null
  score: number | null
  kills: number | null
  misses: number | null
  scenario_id: string | null
  scenarios: { name: string } | null
  log_entries: Array<{
    value: number
    metrics: MetricRef | null
  }> | null
}

const AIM_METRICS: Record<string, MetricRef> = {
  Accuracy: { id: 'm-acc', name: 'Accuracy', unit: '%', direction: 'higher_better' },
  Score: { id: 'm-score', name: 'Score', unit: null, direction: 'higher_better' },
  Kills: { id: 'm-kills', name: 'Kills', unit: null, direction: 'higher_better' },
  Misses: { id: 'm-misses', name: 'Misses', unit: null, direction: 'lower_better' },
}

const WATER_METRIC: MetricRef = {
  id: 'm-water',
  name: 'Water Intake',
  unit: 'oz',
  direction: 'higher_better',
}

const STUDY_METRIC: MetricRef = {
  id: 'm-study',
  name: 'Study Time',
  unit: 'min',
  direction: 'higher_better',
}

function entriesFromMetrics(
  values: Partial<Record<string, number>>
): ValidationLogRow['log_entries'] {
  return Object.entries(values)
    .filter((entry): entry is [string, number] => Number.isFinite(entry[1]))
    .map(([name, value]) => ({
      value,
      metrics: AIM_METRICS[name] ?? null,
    }))
}

export function aimCanonicalLogRow(
  overrides: Partial<ValidationLogRow> & {
    id: string
    date: string
    source?: string
    metricValues?: Partial<Record<string, number>>
  }
): ValidationLogRow {
  const { id, date, source, metricValues: metricOverrides, log_entries, ...rest } =
    overrides
  const metricValues = metricOverrides ?? {
    Accuracy: 92,
    Score: 120,
    Kills: 50,
    Misses: 4,
  }

  return {
    session_timestamp: `${date}T12:00:00.000Z`,
    created_at: `${date}T18:00:00.000Z`,
    accuracy: null,
    score: null,
    kills: null,
    misses: null,
    scenario_id: 'scenario-1',
    scenarios: { name: 'Test Scenario' },
    ...rest,
    id,
    date,
    source: source ?? 'manual',
    log_entries:
      log_entries === null
        ? null
        : (log_entries ?? entriesFromMetrics(metricValues)),
  }
}

export function aimLegacyManualLogRow(
  overrides: Partial<ValidationLogRow> & { id: string; date: string }
): ValidationLogRow {
  const { id, date, ...rest } = overrides
  return {
    session_timestamp: `${date}T12:00:00.000Z`,
    created_at: `${date}T18:00:00.000Z`,
    source: 'manual',
    accuracy: 88,
    score: 9000,
    kills: 100,
    misses: null,
    scenario_id: 'scenario-1',
    scenarios: { name: 'Legacy Drill' },
    log_entries: null,
    ...rest,
    id,
    date,
  }
}

export function kovaaksImportLogRow(
  overrides: Partial<ValidationLogRow> & { id: string; date: string }
): ValidationLogRow {
  return aimCanonicalLogRow({
    source: 'kovaaks',
    metricValues: {
      Accuracy: 95.4,
      Score: 139.3,
      Kills: 146,
      Misses: 7,
    },
    ...overrides,
  })
}

export function waterIntakeLogRow(
  overrides: Partial<ValidationLogRow> & { id: string; date: string; amountOz: number }
): ValidationLogRow {
  const { amountOz, id, date, ...rest } = overrides
  return {
    session_timestamp: `${date}T12:00:00.000Z`,
    created_at: `${date}T18:00:00.000Z`,
    source: 'water',
    accuracy: null,
    score: null,
    kills: null,
    misses: null,
    scenario_id: null,
    scenarios: null,
    ...rest,
    id,
    date,
    log_entries: [{ value: amountOz, metrics: WATER_METRIC }],
  }
}

export function learningStudyLogRow(
  overrides: Partial<ValidationLogRow> & {
    id: string
    date: string
    durationMinutes: number
  }
): ValidationLogRow {
  const { durationMinutes, id, date, ...rest } = overrides
  return {
    session_timestamp: `${date}T12:00:00.000Z`,
    created_at: `${date}T18:00:00.000Z`,
    source: 'learning',
    accuracy: null,
    score: null,
    kills: null,
    misses: null,
    scenario_id: null,
    scenarios: null,
    ...rest,
    id,
    date,
    log_entries: [{ value: durationMinutes, metrics: STUDY_METRIC }],
  }
}

export function developerActivityLogRow(
  overrides: Partial<ValidationLogRow> & { id: string; date: string }
): ValidationLogRow {
  const { id, date, ...rest } = overrides
  return {
    session_timestamp: `${date}T12:00:00.000Z`,
    created_at: `${date}T18:00:00.000Z`,
    source: 'developer',
    accuracy: null,
    score: null,
    kills: null,
    misses: null,
    scenario_id: null,
    scenarios: null,
    log_entries: null,
    ...rest,
    id,
    date,
  }
}

type OrderClause = {
  column: string
  ascending: boolean
  nullsFirst?: boolean
}

function compareLogRows(
  a: ValidationLogRow,
  b: ValidationLogRow,
  orders: OrderClause[]
): number {
  for (const { column, ascending, nullsFirst } of orders) {
    const av = a[column as keyof ValidationLogRow]
    const bv = b[column as keyof ValidationLogRow]
    let cmp = 0

    if (av == null && bv == null) {
      cmp = 0
    } else if (av == null) {
      cmp = nullsFirst ? -1 : 1
    } else if (bv == null) {
      cmp = nullsFirst ? 1 : -1
    } else if (typeof av === 'string' && typeof bv === 'string') {
      cmp = av.localeCompare(bv)
    }

    if (cmp !== 0) {
      return ascending ? cmp : -cmp
    }
  }

  return 0
}

export function createLogsFetchSupabase(rows: ValidationLogRow[]) {
  const select = vi.fn(() => {
    const orders: OrderClause[] = []

    const terminal = {
      range: async (from: number, to: number) => {
        const sorted = [...rows].sort((a, b) => compareLogRows(a, b, orders))
        return { data: sorted.slice(from, to + 1), error: null }
      },
    }

    const makeOrder = (remaining: number) => ({
      order: (
        column: string,
        opts?: { ascending?: boolean; nullsFirst?: boolean }
      ) => {
        orders.push({
          column,
          ascending: opts?.ascending ?? true,
          nullsFirst: opts?.nullsFirst,
        })
        if (remaining <= 1) {
          return terminal
        }
        return makeOrder(remaining - 1)
      },
    })

    return { eq: vi.fn(() => makeOrder(3)) }
  })

  const supabase = {
    from: vi.fn((table: string) => {
      if (table === 'logs') {
        return { select }
      }
      throw new Error(`Unexpected table: ${table}`)
    }),
  }

  return supabase as unknown as import('@supabase/supabase-js').SupabaseClient<Database>
}
