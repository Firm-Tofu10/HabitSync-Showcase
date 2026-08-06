export type SleepEntry = {
  logId: string
  /** Performed calendar day (YYYY-MM-DD). */
  date: string
  performedAt: string
  loggedAt: string | null
  durationHours: number
  confidence: 'estimated' | 'user_reported' | null
  initializationSource: string | null
}

export type SleepLogMetadata = {
  entryType: 'sleep'
  sleepDurationHours: number
  confidence?: 'estimated' | 'user_reported'
  initializationSource?: string
}
