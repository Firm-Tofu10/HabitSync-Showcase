import type { LogDisplayRecord } from '@/lib/analytics/types'
import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import {
  resolveCheckoffDayOutcome,
  type CheckoffCompletionOutcome,
} from '@/lib/habits/checkoff-completion-outcome'
import type { HabitExpectation } from '@/lib/habits/habit-expectation'
import { resolveHabitExpectation } from '@/lib/habits/habit-expectation-defaults'
import { formatAlternativeFulfillmentViaLabel } from '@/lib/presentation/alternative-fulfillment-dashboard'
import { PRESENTATION_TERMINOLOGY } from '@/lib/presentation/terminology'

import { hasHabitDayRequirementsComplete } from './habit-day-requirement-presentation'
import {
  presentFulfilledExpectationBadge,
  presentFulfilledExpectationDetail,
  presentFulfilledExpectationPageDescription,
  presentFulfilledExpectationTitle,
  resolveExpectationProgressNarration,
} from './expectation-status-messaging'

export type CheckoffHabitDayStatusKind =
  | 'unanswered'
  | 'yes'
  | 'no'
  | 'alternative_fulfillment'
  | 'period_met'
  | 'pending_focus_context'

export type CheckoffHabitDayLoggingPresentation = {
  statusKind: CheckoffHabitDayStatusKind
  /** Habit Day answer for this habit's own logs on the selected day. */
  dayOutcome: CheckoffCompletionOutcome | null
  /**
   * Focus / Dashboard would treat today's obligation as complete
   * (local Yes/No, period target, or alternative-fulfillment enrichment).
   */
  obligationMet: boolean
  /** When obligation is met without a local answer (period / cluster). */
  obligationMetWithoutLocalAnswer: boolean
  /** Short status chip / headline. */
  statusLabel: string | null
  /** Primary status sentence for the Outcome panel. */
  statusTitle: string
  /** Optional explanation — why Dashboard and this page agree. */
  statusDetail: string | null
  /** PageHeader description — must not contradict Dashboard Focus. */
  pageDescription: string
  panelTitle: string
  /** Primary Yes / No CTA — false when answered, Focus-covered, or still resolving Focus context. */
  showOutcomePrompt: boolean
}

/**
 * Canonical Habit Day logging presentation for Checkoff overview / Outcome Logging forms.
 * Aligns habit-page CTA and copy with Dashboard Focus completion semantics.
 * Consumes platform summary evaluation (including alternativeFulfillment) when provided.
 */
export function presentCheckoffHabitDayLogging(input: {
  logs: readonly LogDisplayRecord[]
  /** Day being viewed / logged (usually Habit Day). */
  referenceDate: string
  habitName: string
  archetypeConfig?: unknown
  /**
   * When true, apply Focus obligation-met signals from the platform summary
   * (period target / alternative fulfillment). Use only for the current Habit Day.
   */
  applyFocusObligation?: boolean
  /**
   * False while relationship / sibling logs needed for Focus parity are still loading.
   * Prevents flashing an unanswered Yes/No prompt that contradicts Dashboard Completed Today.
   */
  focusContextReady?: boolean
  platformSummary?: HabitPlatformSummary | null
}): CheckoffHabitDayLoggingPresentation {
  const dayOutcome = resolveCheckoffDayOutcome(input.logs, input.referenceDate)
  const expectation: HabitExpectation = resolveHabitExpectation(
    input.archetypeConfig,
    input.habitName
  )
  const focusContextReady = input.focusContextReady !== false

  if (input.applyFocusObligation && !focusContextReady && dayOutcome === null) {
    return {
      statusKind: 'pending_focus_context',
      dayOutcome: null,
      obligationMet: false,
      obligationMetWithoutLocalAnswer: false,
      statusLabel: null,
      statusTitle: 'Checking today\'s Focus status…',
      statusDetail: 'Matching Dashboard Completed Today / Remaining Focus.',
      pageDescription: 'Checking whether today\'s Focus obligation is already covered.',
      panelTitle: 'Outcome',
      showOutcomePrompt: false,
    }
  }

  const alternativeFulfillment = input.platformSummary?.alternativeFulfillment
  const alternativeSatisfied = Boolean(alternativeFulfillment?.satisfied)

  // Habit Day success (C7 Stage 3B) — Requirement Evaluation + AF Focus overlays.
  const habitDayComplete =
    Boolean(input.platformSummary) &&
    hasHabitDayRequirementsComplete(input.platformSummary!, input.referenceDate, {
      expectation,
      archetypeConfig: input.archetypeConfig,
    })

  const obligationMetFromSummary =
    Boolean(input.applyFocusObligation) && (habitDayComplete || alternativeSatisfied)

  const obligationMet =
    dayOutcome === 'yes' || dayOutcome === 'no' || obligationMetFromSummary

  const obligationMetWithoutLocalAnswer = dayOutcome === null && obligationMetFromSummary

  if (dayOutcome === 'yes') {
    return {
      statusKind: 'yes',
      dayOutcome,
      obligationMet: true,
      obligationMetWithoutLocalAnswer: false,
      statusLabel: PRESENTATION_TERMINOLOGY.outcomeYes,
      statusTitle: PRESENTATION_TERMINOLOGY.completedToday,
      statusDetail: 'You answered Yes for this Habit Day.',
      pageDescription: `${PRESENTATION_TERMINOLOGY.completedToday} — outcome recorded.`,
      panelTitle: PRESENTATION_TERMINOLOGY.completedToday,
      showOutcomePrompt: false,
    }
  }

  if (dayOutcome === 'no') {
    return {
      statusKind: 'no',
      dayOutcome,
      obligationMet: true,
      obligationMetWithoutLocalAnswer: false,
      statusLabel: PRESENTATION_TERMINOLOGY.notToday,
      statusTitle: PRESENTATION_TERMINOLOGY.notToday,
      statusDetail:
        'Removed from Remaining Focus. Not counted toward Completed Today or Focus Progress.',
      pageDescription: 'Not Today for this Habit Day — not in Completed Today.',
      panelTitle: 'Outcome',
      showOutcomePrompt: false,
    }
  }

  // Habit Day RE complete without a local Outcome Logging answer (daily bridge).
  if (dayOutcome === null && habitDayComplete) {
    return {
      statusKind: 'yes',
      dayOutcome: null,
      obligationMet: true,
      obligationMetWithoutLocalAnswer: true,
      statusLabel: PRESENTATION_TERMINOLOGY.outcomeYes,
      statusTitle: PRESENTATION_TERMINOLOGY.completedToday,
      statusDetail: 'Habit Day requirements are satisfied for this day.',
      pageDescription: `${PRESENTATION_TERMINOLOGY.completedToday}.`,
      panelTitle: PRESENTATION_TERMINOLOGY.completedToday,
      showOutcomePrompt: false,
    }
  }

  if (obligationMetWithoutLocalAnswer && alternativeSatisfied && alternativeFulfillment) {
    const via = formatAlternativeFulfillmentViaLabel(alternativeFulfillment.contributors)
    const viaClause = via || `via ${alternativeFulfillment.clusterLabel}`
    const completedVia = via
      ? `Completed ${via}`
      : `Completed via ${alternativeFulfillment.clusterLabel}`
    return {
      statusKind: 'alternative_fulfillment',
      dayOutcome: null,
      obligationMet: true,
      obligationMetWithoutLocalAnswer: true,
      statusLabel: PRESENTATION_TERMINOLOGY.completedToday,
      statusTitle: completedVia,
      statusDetail: `Today's expectation is fulfilled ${viaClause}. Same Focus state as the Dashboard.`,
      pageDescription: `${completedVia}.`,
      panelTitle: PRESENTATION_TERMINOLOGY.completedToday,
      showOutcomePrompt: false,
    }
  }

  if (obligationMetWithoutLocalAnswer) {
    const progress = input.platformSummary
      ? resolveExpectationProgressNarration(input.platformSummary)
      : null
    return {
      statusKind: 'period_met',
      dayOutcome: null,
      obligationMet: true,
      obligationMetWithoutLocalAnswer: true,
      statusLabel: presentFulfilledExpectationBadge(progress, expectation.frequency),
      statusTitle: presentFulfilledExpectationTitle(progress, expectation.frequency),
      statusDetail: presentFulfilledExpectationDetail(progress),
      pageDescription: presentFulfilledExpectationPageDescription(
        progress,
        expectation.frequency
      ),
      panelTitle: PRESENTATION_TERMINOLOGY.completedToday,
      showOutcomePrompt: false,
    }
  }

  return {
    statusKind: 'unanswered',
    dayOutcome: null,
    obligationMet: false,
    obligationMetWithoutLocalAnswer: false,
    statusLabel: null,
    statusTitle: 'What happened today?',
    statusDetail: null,
    pageDescription: "Record today's outcome — Yes or No.",
    panelTitle: 'Outcome',
    showOutcomePrompt: true,
  }
}
