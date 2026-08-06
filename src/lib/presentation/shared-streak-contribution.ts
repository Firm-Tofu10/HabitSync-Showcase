/**
 * Shared-streak contribution — presentation metadata only.
 *
 * Answers: "What activity actually occurred during this shared streak?"
 * (composition), not "Which habit fulfilled each expectation period?"
 *
 * The shared streak length is supplied by the caller (Consistency-owned).
 * This helper only aggregates per-member activity counts inside that streak
 * and computes percentages. There is no "Both" category — mixed periods
 * contribute independently to each member's count.
 *
 * Spec: docs/architecture/relationships/alternative-fulfillment.md
 * (§ Shared streak contribution).
 */

export type SharedStreakPeriodUnit = 'day' | 'week'
export type SharedStreakActivityUnit = 'session' | 'day'

export type SharedStreakContributionMemberActivity = {
  habitId: string
  habitName: string
  /** Successful activities inside the shared streak (sessions or active days). */
  activityCount: number
}

export type SharedStreakContributionRow = {
  key: string
  label: string
  /**
   * Activity count for this member (field name retained for presentation
   * compatibility with existing row rendering).
   */
  days: number
  /** Integer percent of total activity; rows sum to 100 when activity &gt; 0. */
  percent: number
  kind: 'member'
}

export type SharedStreakContributionBreakdown = {
  /**
   * Shared streak length (expectation periods). Unrelated to the sum of
   * activity counts. Unit is {@link periodUnit}.
   */
  sharedStreakDays: number
  /** Unit for the shared streak length (week vs day). */
  periodUnit: SharedStreakPeriodUnit
  /** Unit for contribution row counts (session vs day). */
  activityUnit: SharedStreakActivityUnit
  rows: SharedStreakContributionRow[]
}

/**
 * Largest-remainder percentages so integer percents always sum to 100.
 */
export function allocateIntegerPercents(parts: readonly number[]): number[] {
  const total = parts.reduce((sum, value) => sum + value, 0)
  if (total <= 0) {
    return parts.map(() => 0)
  }

  const exact = parts.map((value) => (value * 100) / total)
  const floored = exact.map((value) => Math.floor(value))
  let remaining = 100 - floored.reduce((sum, value) => sum + value, 0)

  const order = exact
    .map((value, index) => ({ index, fraction: value - floored[index]! }))
    .sort((left, right) => right.fraction - left.fraction || left.index - right.index)

  const result = [...floored]
  for (const entry of order) {
    if (remaining <= 0) {
      break
    }
    result[entry.index] = (result[entry.index] ?? 0) + 1
    remaining -= 1
  }
  return result
}

function formatPeriodUnit(unit: SharedStreakPeriodUnit, count: number): string {
  if (unit === 'week') {
    return count === 1 ? 'week' : 'weeks'
  }
  return count === 1 ? 'day' : 'days'
}

function formatActivityUnit(unit: SharedStreakActivityUnit, count: number): string {
  if (unit === 'session') {
    return count === 1 ? 'session' : 'sessions'
  }
  return count === 1 ? 'day' : 'days'
}

/**
 * Build contribution as composition of activity inside a shared streak.
 * Does not classify periods as exclusive/Both — each member's activity
 * counts independently.
 */
export function buildSharedStreakContributionBreakdown(input: {
  sharedStreakLength: number
  periodUnit: SharedStreakPeriodUnit
  activityUnit: SharedStreakActivityUnit
  members: readonly SharedStreakContributionMemberActivity[]
}): SharedStreakContributionBreakdown | null {
  if (input.sharedStreakLength <= 0 || input.members.length < 2) {
    return null
  }

  const activeMembers = input.members
    .filter((member) => member.activityCount > 0)
    .slice()
    .sort((left, right) => left.habitName.localeCompare(right.habitName))

  if (activeMembers.length === 0) {
    return null
  }

  const percents = allocateIntegerPercents(activeMembers.map((member) => member.activityCount))

  return {
    sharedStreakDays: input.sharedStreakLength,
    periodUnit: input.periodUnit,
    activityUnit: input.activityUnit,
    rows: activeMembers.map((member, index) => ({
      key: member.habitId,
      label: member.habitName,
      days: member.activityCount,
      percent: percents[index] ?? 0,
      kind: 'member' as const,
    })),
  }
}

export function formatSharedStreakContributionLines(
  breakdown: SharedStreakContributionBreakdown
): string[] {
  return breakdown.rows.map((row) => {
    const unit = formatActivityUnit(breakdown.activityUnit, row.days)
    return `${row.label} ............ ${row.days} ${unit} (${row.percent}%)`
  })
}

export function formatSharedStreakLengthLabel(
  breakdown: Pick<SharedStreakContributionBreakdown, 'sharedStreakDays' | 'periodUnit'>
): string {
  const n = breakdown.sharedStreakDays
  return `${n} ${formatPeriodUnit(breakdown.periodUnit, n)}`
}
