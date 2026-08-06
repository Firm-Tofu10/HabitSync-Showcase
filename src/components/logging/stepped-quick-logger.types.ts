export type SteppedQuickLoggerStep = {
  value: number
  label?: string
}

export type SteppedQuickLoggerProps = {
  /** Primary question — one meaningful decision for the user. */
  question: string
  /** Discrete selectable values in display order. */
  steps: readonly SteppedQuickLoggerStep[]
  /** Unit suffix shown after the selected value (e.g. "oz", "min"). */
  unit: string
  /** Called immediately when the user commits a step selection. */
  onSelect: (value: number) => void | Promise<void>
  disabled?: boolean
  submitting?: boolean
  /** Label on the collapsed expand control. */
  collapsedLabel?: string
  /** Whether the step selector starts expanded. */
  defaultExpanded?: boolean
  /** When true, render the selector body without an internal expand/collapse control. */
  inline?: boolean
  id?: string
}
