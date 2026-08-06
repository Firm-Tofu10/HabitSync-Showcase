/**
 * Standardized presentation copy — one product voice across surfaces.
 * Authority: docs/architecture/experience-architecture/presentation-language-contract.md
 */
export const PRESENTATION_TERMINOLOGY = {
  loggedToday: 'Logged Today',
  completedToday: 'Completed Today',
  /** Checkoff Outcome Logging — factual answers, not engine interpretations. */
  outcomeYes: 'Yes',
  /** Stored as Outcome Logging `no`; Dashboard label for platform consistency. */
  outcomeNo: 'Not Today',
  notToday: 'Not Today',
  weeklyGoalMet: 'Weekly Goal Met',
  remainingFocus: 'Remaining Focus',
  needsPlanningNextWeek: 'Needs Planning Next Week',
  needsPlanningNextWorkPeriod: 'Needs Planning Next Work Period',
  needsPlanningNextPeriod: 'Needs Planning Next Habit Period',
  currentHabitDay: 'Current Habit Day',
  weeklyGoal: 'Weekly Goal',
  todaysFocus: "Today's Focus",
  recentActivity: 'Recent Activity',
  /** Shared-streak composition: activity inside the streak, not streak length. */
  activityDuringThisStreak: 'Activity During This Streak',
  sharedStreak: 'Shared Streak',
  health: 'Health',
  healthScore: 'Health Score',
  form: 'Form',
  /** Aim default Form section label (Presentation Language Contract). */
  currentForm: 'Current Form',
  readiness: 'Readiness',
  consistency: 'Consistency',
  /**
   * Clarifies Consistency ≠ Form/Health (consistency-metric-investigation P0).
   * Shown as Activity Summary subtitle — does not rename Consistency %.
   */
  consistencyAttendanceHint: 'Attendance & frequency — not skill performance',
  streak: 'Streak',
  habitDay: 'Habit Day',
  vacationMode: 'Vacation Mode',
  /** Capacity pause reason — single product phrase. */
  expectationsPausedStreakPreserved: 'Expectations paused — streak preserved',
  /** Focus Optional reason when period/AF obligation is already met. */
  alreadyDoneForThisPeriod: 'Already done for this period',
  buildingHistory: 'Building History',
  /** Low-sample Form comparative gate (metric-audit Low band). */
  baselineForming: 'Baseline forming',
  notDue: 'Not Due',
  hydrationToday: 'Hydration today',
  studyToday: 'Study today',
  noRecentActivity: 'No recent activity logged yet.',
  noHistory: 'No history yet.',
  noData: 'No data yet.',
  loading: 'Loading…',
  estimated: 'Estimated',
} as const
