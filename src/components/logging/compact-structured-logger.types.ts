import type { ReactNode } from 'react'

export type CompactStructuredOption = {
  value: string
  label: string
}

export type CompactStructuredFieldBase = {
  id: string
  label: string
  required?: boolean
}

export type CompactStructuredChoiceField = CompactStructuredFieldBase & {
  type: 'choice'
  options: readonly CompactStructuredOption[]
}

/** Preset buttons plus numeric custom input — value is minutes as string or number. */
export type CompactStructuredDurationField = CompactStructuredFieldBase & {
  type: 'duration'
  options: readonly CompactStructuredOption[]
  min?: number
  max?: number
  customInputLabel?: string
  placeholder?: string
}

export type CompactStructuredSelectField = CompactStructuredFieldBase & {
  type: 'select'
  options: readonly CompactStructuredOption[]
}

export type CompactStructuredTextField = CompactStructuredFieldBase & {
  type: 'text'
  placeholder?: string
}

export type CompactStructuredNumberField = CompactStructuredFieldBase & {
  type: 'number'
  min?: number
  max?: number
  placeholder?: string
}

export type CompactStructuredCheckboxField = CompactStructuredFieldBase & {
  type: 'checkbox'
}

export type CompactStructuredTextareaField = CompactStructuredFieldBase & {
  type: 'textarea'
  placeholder?: string
}

export type CompactStructuredField =
  | CompactStructuredChoiceField
  | CompactStructuredDurationField
  | CompactStructuredSelectField
  | CompactStructuredTextField
  | CompactStructuredNumberField
  | CompactStructuredCheckboxField
  | CompactStructuredTextareaField

export type CompactStructuredLoggerValue = string | number | boolean

export type CompactStructuredLoggerValues = Record<string, CompactStructuredLoggerValue>

export type CompactStructuredLoggerProps = {
  /** Panel heading — e.g. "Study Session". */
  title: string
  /** Primary fields shown immediately (2–5 meaningful decisions). */
  fields: readonly CompactStructuredField[]
  /** Optional fields behind progressive disclosure. */
  advancedFields?: readonly CompactStructuredField[]
  values: CompactStructuredLoggerValues
  onChange: (fieldId: string, value: CompactStructuredLoggerValue) => void
  /** Parent invokes canonical writer — primitive never writes to storage. */
  onSubmit: () => void | Promise<void>
  submitLabel?: string
  advancedLabel?: string
  disabled?: boolean
  submitting?: boolean
  /** Slot for performed-date or other archetype-specific disclosure. */
  footer?: ReactNode
  id?: string
}
