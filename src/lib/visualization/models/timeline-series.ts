import type { VisualizationModelBase } from '../types/common'

/** A discrete event positioned on a time axis. */
export interface TimelineEvent {
  /** ISO date of the event. */
  date: string
  label: string
  /** Optional value associated with the event. */
  value?: number | null
  categoryId?: string
  /** Optional normalized 0..1 emphasis. */
  intensity?: number
}

/**
 * TimelineSeries — discrete events along a time axis.
 *
 * Answers: "When did key things happen?" / "What did my recent sessions look like?"
 */
export interface TimelineSeries extends VisualizationModelBase {
  kind: 'timeline_series'
  events: TimelineEvent[]
}
