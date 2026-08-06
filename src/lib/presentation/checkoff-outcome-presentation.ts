/**
 * Shared Outcome Logging presentation copy for Checkoff habits.
 * Evidence vocabulary: Unanswered · Yes · No
 */

export const CHECKOFF_OUTCOME_COPY = {
  /** Neutral persistence confirmation — never implies habit success. */
  outcomeRecorded: 'Outcome recorded.',
  unansweredAction: 'Answer',
  yes: 'Yes',
  /** Product label for Outcome Logging `no` — resolves Focus without activity. */
  no: 'Not Today',
  timelineYes: '✅ Yes',
  timelineNo: '❌ Not Today',
  defaultQuestion: 'What happened today?',
} as const

const CHECKOFF_OUTCOME_QUESTIONS: Readonly<Record<string, string>> = {
  'rock climbing': 'Did you climb today?',
  gym: 'Did you go to the gym today?',
  'pack lunch': 'Did you pack lunch today?',
  'on time to work': 'Were you on time to work today?',
  'on-time for work': 'Were you on time to work today?',
}

/** Habit-specific Outcome Logging prompt when available. */
export function resolveCheckoffOutcomeQuestion(habitName: string | null | undefined): string {
  const key = habitName?.trim().toLowerCase() ?? ''
  return CHECKOFF_OUTCOME_QUESTIONS[key] ?? CHECKOFF_OUTCOME_COPY.defaultQuestion
}

export function formatCheckoffTimelineOutcome(outcome: 'yes' | 'no'): string {
  return outcome === 'no' ? CHECKOFF_OUTCOME_COPY.timelineNo : CHECKOFF_OUTCOME_COPY.timelineYes
}
