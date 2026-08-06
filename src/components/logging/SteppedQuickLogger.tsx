'use client'

import { useCallback, useId, useState } from 'react'

import type { SteppedQuickLoggerProps } from './stepped-quick-logger.types'

const panelStyle = {
  border: '1px solid var(--border)',
  borderRadius: 12,
  background: 'var(--surface-muted)',
  overflow: 'hidden',
} as const

const toggleStyle = {
  width: '100%',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
  padding: '12px 14px',
  border: 'none',
  background: 'transparent',
  color: 'var(--foreground)',
  cursor: 'pointer',
  fontSize: 14,
  fontWeight: 600,
  textAlign: 'left' as const,
}

const stepButtonStyle = (active: boolean, disabled: boolean) => ({
  flex: '1 1 0',
  minWidth: 0,
  padding: '10px 4px',
  borderRadius: 8,
  border: active ? '2px solid var(--accent)' : '1px solid var(--border)',
  background: active ? 'var(--surface)' : 'var(--background)',
  color: 'var(--foreground)',
  cursor: disabled ? 'not-allowed' : 'pointer',
  fontSize: 12,
  fontWeight: active ? 700 : 600,
  opacity: disabled ? 0.6 : 1,
})

function formatStepLabel(value: number, unit: string, label?: string): string {
  if (label) {
    return label
  }
  return `${value} ${unit}`
}

/**
 * Level 1 presentation primitive — one discrete decision, immediate commit.
 * Archetype-agnostic; parents wire canonical logging pipelines via {@link onSelect}.
 */
export function SteppedQuickLogger({
  question,
  steps,
  unit,
  onSelect,
  disabled = false,
  submitting = false,
  collapsedLabel = 'Quick log',
  defaultExpanded = false,
  inline = false,
  id: idProp,
}: SteppedQuickLoggerProps) {
  const generatedId = useId()
  const panelId = idProp ?? generatedId
  const [expanded, setExpanded] = useState(defaultExpanded || inline)
  const [sliderIndex, setSliderIndex] = useState(0)
  const [activeIndex, setActiveIndex] = useState<number | null>(null)

  const isDisabled = disabled || submitting || steps.length === 0
  const selectedStep = steps[sliderIndex]

  const commitStep = useCallback(
    async (index: number) => {
      if (isDisabled || index < 0 || index >= steps.length) {
        return
      }

      setSliderIndex(index)
      setActiveIndex(index)
      await onSelect(steps[index].value)
      setActiveIndex(null)
    },
    [isDisabled, onSelect, steps]
  )

  const handleSliderChange = (index: number) => {
    if (isDisabled) {
      return
    }
    setSliderIndex(index)
  }

  const handleSliderCommit = () => {
    void commitStep(sliderIndex)
  }

  if (steps.length === 0) {
    return null
  }

  const body = (
    <div id={`${panelId}-body`} style={{ padding: inline ? 0 : '0 14px 14px' }}>
      <p style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 600 }}>{question}</p>

      <div
        style={{
          marginBottom: 12,
          padding: '12px 14px',
          borderRadius: 10,
          border: '1px solid var(--border)',
          background: 'var(--background)',
          textAlign: 'center',
          fontSize: 22,
          fontWeight: 700,
        }}
      >
        {selectedStep
          ? formatStepLabel(selectedStep.value, unit, selectedStep.label)
          : '—'}
      </div>

      <input
        type="range"
        min={0}
        max={steps.length - 1}
        step={1}
        value={sliderIndex}
        disabled={isDisabled}
        aria-label={question}
        onChange={(event) => handleSliderChange(Number(event.target.value))}
        onMouseUp={handleSliderCommit}
        onTouchEnd={handleSliderCommit}
        style={{ width: '100%', marginBottom: 12 }}
      />

      <div style={{ display: 'flex', gap: 6 }}>
        {steps.map((step, index) => (
          <button
            key={`${step.value}-${index}`}
            type="button"
            disabled={isDisabled}
            aria-pressed={activeIndex === index}
            onClick={() => void commitStep(index)}
            style={stepButtonStyle(sliderIndex === index, isDisabled)}
          >
            {step.label ?? step.value}
          </button>
        ))}
      </div>

      {submitting ? (
        <p style={{ margin: '10px 0 0', fontSize: 12, color: 'var(--muted-foreground)' }}>
          Logging…
        </p>
      ) : null}
    </div>
  )

  if (inline) {
    return <div style={panelStyle}>{body}</div>
  }

  return (
    <div style={panelStyle}>
      <button
        type="button"
        style={toggleStyle}
        aria-expanded={expanded}
        aria-controls={`${panelId}-body`}
        onClick={() => setExpanded((open) => !open)}
      >
        <span>{collapsedLabel}</span>
        <span aria-hidden style={{ color: 'var(--muted-foreground)' }}>
          {expanded ? '▲' : '▼'}
        </span>
      </button>

      {expanded ? body : null}
    </div>
  )
}
