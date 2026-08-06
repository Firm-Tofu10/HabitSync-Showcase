/**
 * Canonical streak presentation — Presentation Layer sole owner.
 *
 * Dashboard answers two questions only:
 * 1. How long has this streak been maintained?
 * 2. Am I on track to preserve it? (opportunity progress when targetCount > 1)
 *
 * ## Fixed-duration hierarchy (daily only)
 *
 * Daily opportunity streaks and Active Streak day counts may be decomposed into
 * fixed 7-day weeks + remainder days (e.g. 16 days → 2 weeks + 2 days). This is
 * the same duration, not a calendar interpretation.
 *
 * Weekly / monthly opportunity streaks stay as a single native level — do not
 * decompose native opportunity units into smaller units.
 *
 * ## Calendar hierarchy (blocked — missing platform data)
 *
 * Years / months / calendar remainders require an authoritative streak start
 * date on Platform Summary. Not implemented here. See
 * streak-calendar-hierarchy-gap.md.
 *
 * Opportunity progress remains independent
 * (currentWindowProgressCount / targetCount).
 */

import type { ConsistencyStreakResult, ExpectationWindowFrequency } from '@/lib/consistency'

export type StreakPresentationUnit = 'day' | 'week' | 'month'

export type HierarchicalStreakLevelUnit = 'year' | 'month' | 'week' | 'day'

export type HierarchicalStreakLevel = {
  unit: HierarchicalStreakLevelUnit
  value: number
  label: string
  icon: '🔥' | '🧊'
}

export type OpportunityProgressPresentation = {
  progressCount: number
  targetCount: number
  /** e.g. ■■□ */
  blocks: string
  /** e.g. "2 / 3 this week" */
  label: string
  windowLabel: 'today' | 'this week' | 'this month'
}

export type HierarchicalStreakPresentation = {
  levels: HierarchicalStreakLevel[]
  opportunityProgress: OpportunityProgressPresentation | null
  /**
   * Single-line label in the opportunity's native unit (or Active Streak days).
   * Used by compact heroes, metrics, and legacy adapter helpers.
   */
  compactLabel: string
  /** Top hierarchy level label (e.g. "2 weeks"), or compactLabel when empty. */
  primaryLabel: string
  primaryIcon: '🔥' | '🧊'
  /** True when presentation is backed by consistencyStreak (not Active fallback). */
  isOpportunityBased: boolean
  /**
   * True when a remainder calendar hierarchy could not be built because
   * Platform Summary does not expose an authoritative streak start date.
   */
  calendarHierarchyUnavailable: boolean
}

export function resolveStreakPresentationUnit(
  frequency: ExpectationWindowFrequency | undefined
): StreakPresentationUnit {
  switch (frequency) {
    case 'weekly':
      return 'week'
    case 'monthly':
      return 'month'
    case 'daily':
    default:
      return 'day'
  }
}

export function formatStreakPresentationUnit(
  unit: StreakPresentationUnit,
  count: number
): string {
  switch (unit) {
    case 'week':
      return count === 1 ? 'week' : 'weeks'
    case 'month':
      return count === 1 ? 'month' : 'months'
    case 'day':
    default:
      return count === 1 ? 'day' : 'days'
  }
}

function unitToLevelUnit(unit: StreakPresentationUnit): HierarchicalStreakLevelUnit {
  switch (unit) {
    case 'week':
      return 'week'
    case 'month':
      return 'month'
    case 'day':
    default:
      return 'day'
  }
}

function formatLevelUnit(unit: HierarchicalStreakLevelUnit, value: number): string {
  switch (unit) {
    case 'year':
      return value === 1 ? 'year' : 'years'
    case 'month':
      return value === 1 ? 'month' : 'months'
    case 'week':
      return value === 1 ? 'week' : 'weeks'
    case 'day':
    default:
      return value === 1 ? 'day' : 'days'
  }
}

function level(
  unit: HierarchicalStreakLevelUnit,
  value: number
): HierarchicalStreakLevel | null {
  if (value <= 0) {
    return null
  }
  return {
    unit,
    value,
    label: `${value} ${formatLevelUnit(unit, value)}`,
    icon: '🔥',
  }
}

/** Fixed-length week used only for daily duration decomposition. */
const DAYS_PER_FIXED_WEEK = 7

/**
 * Decompose a known day count into fixed 7-day weeks + remainder days.
 * Zero levels omitted. Does not use calendar months/years.
 */
function levelsFromFixedDayDuration(dayCount: number): HierarchicalStreakLevel[] {
  const days = Math.max(0, Math.floor(dayCount))
  if (days <= 0) {
    return []
  }
  const weeks = Math.floor(days / DAYS_PER_FIXED_WEEK)
  const remainderDays = days % DAYS_PER_FIXED_WEEK
  return [level('week', weeks), level('day', remainderDays)].filter(
    (entry): entry is HierarchicalStreakLevel => entry !== null
  )
}

/**
 * Weekly / monthly opportunity units: single native level only.
 * Daily counts use {@link levelsFromFixedDayDuration}.
 */
function levelsFromNativeCount(
  unit: StreakPresentationUnit,
  count: number
): HierarchicalStreakLevel[] {
  if (unit === 'day') {
    return levelsFromFixedDayDuration(count)
  }
  const entry = level(unitToLevelUnit(unit), count)
  return entry ? [entry] : []
}

function nativeCompactLabel(
  consistencyStreak: ConsistencyStreakResult | null | undefined,
  activeStreak: number
): string {
  if (consistencyStreak) {
    const unit = resolveStreakPresentationUnit(consistencyStreak.frequency)
    const count = consistencyStreak.currentStreak
    return `${count} ${formatStreakPresentationUnit(unit, count)}`
  }
  const count = Math.max(0, activeStreak)
  return `${count} ${formatStreakPresentationUnit('day', count)}`
}

function opportunityWindowLabel(
  frequency: ExpectationWindowFrequency
): OpportunityProgressPresentation['windowLabel'] {
  switch (frequency) {
    case 'monthly':
      return 'this month'
    case 'weekly':
      return 'this week'
    case 'daily':
    default:
      return 'today'
  }
}

function formatOpportunityProgressBlocks(progressCount: number, targetCount: number): string {
  const filled = Math.max(0, Math.min(progressCount, targetCount))
  const empty = Math.max(0, targetCount - filled)
  return `${'■'.repeat(filled)}${'□'.repeat(empty)}`
}

/**
 * Opportunity progress for multi-contribution windows only (targetCount > 1).
 * Answers: "Am I on track to preserve this streak?" — independent of hierarchy.
 */
export function resolveOpportunityProgressPresentation(
  consistencyStreak?: ConsistencyStreakResult | null
): OpportunityProgressPresentation | null {
  if (!consistencyStreak || consistencyStreak.targetCount <= 1) {
    return null
  }

  const progressCount = Math.max(0, consistencyStreak.currentWindowProgressCount)
  const targetCount = consistencyStreak.targetCount
  const windowLabel = opportunityWindowLabel(consistencyStreak.frequency)
  const blocks = formatOpportunityProgressBlocks(progressCount, targetCount)

  return {
    progressCount,
    targetCount,
    blocks,
    label: `${progressCount} / ${targetCount} ${windowLabel}`,
    windowLabel,
  }
}

export function resolveHierarchicalStreakPresentation(input: {
  consistencyStreak?: ConsistencyStreakResult | null
  activeStreak: number
  /**
   * Reserved for future calendar remainder hierarchy once Consistency exposes
   * an authoritative start date on Platform Summary. Ignored today.
   */
  streakStartedOn?: string | null
  referenceDate?: string
}): HierarchicalStreakPresentation {
  const opportunityProgress = resolveOpportunityProgressPresentation(input.consistencyStreak)
  const compactLabel = nativeCompactLabel(input.consistencyStreak, input.activeStreak)

  // Calendar remainder hierarchy requires streakStartedOn (+ referenceDate).
  // Parameters accepted for forward compatibility; unused until Consistency
  // exposes those fields on Platform Summary — see module header.
  void input.streakStartedOn
  void input.referenceDate
  const calendarHierarchyUnavailable = true

  if (input.consistencyStreak) {
    const unit = resolveStreakPresentationUnit(input.consistencyStreak.frequency)
    const levels = levelsFromNativeCount(unit, input.consistencyStreak.currentStreak)
    const primaryIcon = input.consistencyStreak.currentStreak > 0 ? '🔥' : '🧊'
    return {
      levels,
      opportunityProgress,
      compactLabel,
      primaryLabel: levels[0]?.label ?? compactLabel,
      primaryIcon,
      isOpportunityBased: true,
      calendarHierarchyUnavailable,
    }
  }

  const levels = levelsFromNativeCount('day', Math.max(0, input.activeStreak))
  const primaryIcon = input.activeStreak > 0 ? '🔥' : '🧊'
  return {
    levels,
    opportunityProgress: null,
    compactLabel,
    primaryLabel: levels[0]?.label ?? compactLabel,
    primaryIcon,
    isOpportunityBased: false,
    calendarHierarchyUnavailable,
  }
}

/**
 * Shared Streak presentation reuse — qualified concept.
 * Day periods use fixed week/day decomposition; week periods stay native.
 */
export function resolveSharedStreakHierarchyPresentation(input: {
  sharedStreakLength: number
  periodUnit: 'day' | 'week'
}): HierarchicalStreakPresentation {
  const length = Math.max(0, input.sharedStreakLength)
  const unit: StreakPresentationUnit = input.periodUnit === 'week' ? 'week' : 'day'
  const levels = levelsFromNativeCount(unit, length)
  const compactLabel = `${length} ${formatStreakPresentationUnit(unit, length)}`
  return {
    levels,
    opportunityProgress: null,
    compactLabel,
    primaryLabel: levels[0]?.label ?? compactLabel,
    primaryIcon: length > 0 ? '🔥' : '🧊',
    isOpportunityBased: false,
    calendarHierarchyUnavailable: true,
  }
}

/** Compact single-line label from the canonical presentation helper. */
export function formatCompactStreakLabel(input: {
  consistencyStreak?: ConsistencyStreakResult | null
  activeStreak: number
}): string {
  return resolveHierarchicalStreakPresentation(input).compactLabel
}

/**
 * Numeric streak value for metrics that still expose a count.
 * Presentation selection only — Consistency owns the underlying values.
 */
export function resolveCanonicalOrActiveStreak(input: {
  consistencyStreak?: ConsistencyStreakResult | null
  activeStreak: number
}): number {
  if (input.consistencyStreak) {
    return input.consistencyStreak.currentStreak
  }
  return input.activeStreak
}

/** @deprecated Use formatCompactStreakLabel — thin adapter over canonical presentation. */
export function formatCanonicalOrActiveStreakLabel(input: {
  consistencyStreak?: ConsistencyStreakResult | null
  activeStreak: number
}): string {
  return formatCompactStreakLabel(input)
}

export function isPrimaryStreakOpportunityBased(
  consistencyStreak?: ConsistencyStreakResult | null
): boolean {
  return Boolean(consistencyStreak)
}

/** Aria / title text for the full hierarchy. */
export function formatHierarchicalStreakAriaLabel(
  presentation: HierarchicalStreakPresentation
): string {
  const parts = presentation.levels.map((entry) => entry.label)
  if (presentation.opportunityProgress) {
    parts.push(presentation.opportunityProgress.label)
  }
  if (parts.length === 0) {
    return presentation.compactLabel
  }
  return parts.join(', ')
}
