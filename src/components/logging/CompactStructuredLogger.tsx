'use client'

import { useId, useState } from 'react'

import type {
  CompactStructuredField,
  CompactStructuredLoggerProps,
  CompactStructuredLoggerValue,
} from './compact-structured-logger.types'

const panelStyle = {
  border: '1px solid var(--border)',
  borderRadius: 12,
  background: 'var(--surface-muted)',
  padding: '14px',
  display: 'grid',
  gap: 14,
} as const

const labelStyle = {
  display: 'block',
  fontSize: 13,
  fontWeight: 600,
  marginBottom: 6,
} as const

const inputStyle = {
  width: '100%',
  padding: '8px 10px',
  borderRadius: 8,
  border: '1px solid var(--border)',
  background: 'var(--background)',
  color: 'var(--foreground)',
  fontSize: 14,
} as const

const choiceButtonStyle = (active: boolean, disabled: boolean) => ({
  flex: '1 1 0',
  minWidth: 0,
  padding: '10px 4px',
  borderRadius: 8,
  border: active ? '2px solid var(--accent)' : '1px solid var(--border)',
  background: active ? 'var(--surface)' : 'var(--background)',
  color: 'var(--foreground)',
  cursor: disabled ? 'not-allowed' : 'pointer',
  fontSize: 13,
  fontWeight: active ? 700 : 600,
  opacity: disabled ? 0.6 : 1,
})

const disclosureButtonStyle = {
  padding: 0,
  border: 'none',
  background: 'transparent',
  color: 'var(--muted-foreground)',
  fontSize: 13,
  cursor: 'pointer',
  textDecoration: 'underline',
  textAlign: 'left' as const,
}

function renderField(
  field: CompactStructuredField,
  value: CompactStructuredLoggerValue | undefined,
  disabled: boolean,
  onChange: (fieldId: string, value: CompactStructuredLoggerValue) => void
) {
  const fieldId = field.id

  switch (field.type) {
    case 'choice':
      return (
        <div
          style={{ display: 'flex', gap: 6 }}
          role="group"
          aria-label={field.label}
        >
          {field.options.map((option) => {
            const active = String(value ?? '') === option.value
            return (
              <button
                key={option.value}
                type="button"
                disabled={disabled}
                aria-pressed={active}
                onClick={() => onChange(fieldId, option.value)}
                style={choiceButtonStyle(active, disabled)}
              >
                {option.label}
              </button>
            )
          })}
        </div>
      )
    case 'duration': {
      const min = field.min ?? 1
      const max = field.max ?? 480
      const stringValue = value === undefined || value === '' ? '' : String(value)
      const customInputId = `${fieldId}-custom`

      return (
        <div style={{ display: 'grid', gap: 8 }}>
          <div
            style={{ display: 'flex', gap: 6 }}
            role="group"
            aria-label={`${field.label} presets`}
          >
            {field.options.map((option) => {
              const active = stringValue === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  disabled={disabled}
                  aria-pressed={active}
                  onClick={() => onChange(fieldId, option.value)}
                  style={choiceButtonStyle(active, disabled)}
                >
                  {option.label}
                </button>
              )
            })}
          </div>
          <div>
            <label
              htmlFor={customInputId}
              style={{
                display: 'block',
                fontSize: 12,
                fontWeight: 600,
                marginBottom: 4,
                color: 'var(--muted-foreground)',
              }}
            >
              {field.customInputLabel ?? 'Custom (minutes)'}
            </label>
            <input
              id={customInputId}
              type="number"
              min={min}
              max={max}
              value={stringValue}
              disabled={disabled}
              placeholder={field.placeholder}
              onChange={(event) => onChange(fieldId, event.target.value)}
              style={inputStyle}
            />
          </div>
        </div>
      )
    }
    case 'select':
      return (
        <select
          id={fieldId}
          value={String(value ?? '')}
          disabled={disabled}
          onChange={(event) => onChange(fieldId, event.target.value)}
          style={inputStyle}
        >
          {field.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )
    case 'text':
      return (
        <input
          id={fieldId}
          type="text"
          value={String(value ?? '')}
          disabled={disabled}
          placeholder={field.placeholder}
          onChange={(event) => onChange(fieldId, event.target.value)}
          style={inputStyle}
        />
      )
    case 'number':
      return (
        <input
          id={fieldId}
          type="number"
          min={field.min}
          max={field.max}
          value={value === undefined || value === '' ? '' : String(value)}
          disabled={disabled}
          placeholder={field.placeholder}
          onChange={(event) => onChange(fieldId, event.target.value)}
          style={inputStyle}
        />
      )
    case 'checkbox':
      return (
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14 }}>
          <input
            id={fieldId}
            type="checkbox"
            checked={value === true}
            disabled={disabled}
            onChange={(event) => onChange(fieldId, event.target.checked)}
          />
          {field.label}
        </label>
      )
    case 'textarea':
      return (
        <textarea
          id={fieldId}
          value={String(value ?? '')}
          disabled={disabled}
          placeholder={field.placeholder}
          rows={3}
          onChange={(event) => onChange(fieldId, event.target.value)}
          style={{ ...inputStyle, resize: 'vertical' as const }}
        />
      )
    default:
      return null
  }
}

function FieldBlock({
  field,
  value,
  disabled,
  onChange,
}: {
  field: CompactStructuredField
  value: CompactStructuredLoggerValue | undefined
  disabled: boolean
  onChange: (fieldId: string, value: CompactStructuredLoggerValue) => void
}) {
  if (field.type === 'checkbox') {
    return <div>{renderField(field, value, disabled, onChange)}</div>
  }

  return (
    <div>
      <label htmlFor={field.id} style={labelStyle}>
        {field.label}
      </label>
      {renderField(field, value, disabled, onChange)}
    </div>
  )
}

/**
 * Level 2 presentation primitive — few meaningful decisions in a compact layout.
 * Archetype-agnostic; parents wire canonical logging pipelines via {@link onSubmit}.
 */
export function CompactStructuredLogger({
  title,
  fields,
  advancedFields = [],
  values,
  onChange,
  onSubmit,
  submitLabel = 'Log session',
  advancedLabel = 'More options',
  disabled = false,
  submitting = false,
  footer,
  id: idProp,
}: CompactStructuredLoggerProps) {
  const generatedId = useId()
  const panelId = idProp ?? generatedId
  const [showAdvanced, setShowAdvanced] = useState(false)
  const isDisabled = disabled || submitting

  return (
    <div id={panelId} style={panelStyle}>
      <p style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{title}</p>

      {fields.map((field) => (
        <FieldBlock
          key={field.id}
          field={field}
          value={values[field.id]}
          disabled={isDisabled}
          onChange={onChange}
        />
      ))}

      {footer ? <div>{footer}</div> : null}

      {advancedFields.length > 0 ? (
        <div>
          <button
            type="button"
            style={disclosureButtonStyle}
            aria-expanded={showAdvanced}
            aria-controls={`${panelId}-advanced`}
            onClick={() => setShowAdvanced((open) => !open)}
          >
            {showAdvanced ? 'Hide options' : advancedLabel}
          </button>
          {showAdvanced ? (
            <div
              id={`${panelId}-advanced`}
              style={{ marginTop: 10, display: 'grid', gap: 12 }}
            >
              {advancedFields.map((field) => (
                <FieldBlock
                  key={field.id}
                  field={field}
                  value={values[field.id]}
                  disabled={isDisabled}
                  onChange={onChange}
                />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      <button
        type="button"
        disabled={isDisabled}
        onClick={() => void onSubmit()}
        style={{
          width: 'fit-content',
          padding: '10px 16px',
          borderRadius: 8,
          border: 'none',
          background: 'var(--accent)',
          color: '#fff',
          cursor: isDisabled ? 'not-allowed' : 'pointer',
          fontWeight: 600,
          fontSize: 14,
          opacity: isDisabled ? 0.6 : 1,
        }}
      >
        {submitting ? 'Logging…' : submitLabel}
      </button>
    </div>
  )
}
