export const SLEEP_METRIC_NAMES = {
  DURATION: 'Sleep Duration (hours)',
  GOAL: 'Nightly Goal (hours)',
} as const

export const DEFAULT_NIGHTLY_GOAL_HOURS = 8

export const SLEEP_LOG_SOURCE = 'sleep'

export const SLEEP_LOG_ENTRY_TYPE = 'sleep' as const

export const SLEEP_INITIALIZATION_SOURCES = {
  ALPHA_BOOTSTRAP: 'alpha_bootstrap',
} as const

export const SLEEP_CONFIDENCE_VALUES = {
  ESTIMATED: 'estimated',
  USER_REPORTED: 'user_reported',
} as const
