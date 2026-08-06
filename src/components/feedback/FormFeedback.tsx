'use client'

/** Shared form feedback and control styles — presentation only. */

export const formSuccessStyle = {
  margin: '10px 0 0',
  padding: '10px 12px',
  borderRadius: 8,
  fontSize: 13,
  fontWeight: 600,
  color: 'var(--success-foreground, #15803d)',
  background: 'var(--success-surface)',
  border: '1px solid var(--success-border)',
} as const

export const formErrorStyle = {
  margin: '10px 0 0',
  padding: '10px 12px',
  borderRadius: 8,
  fontSize: 13,
  color: 'var(--error-foreground)',
  background: 'var(--error-surface)',
  border: '1px solid var(--error-border)',
} as const

export const formLoadingStyle = {
  margin: 0,
  fontSize: 14,
  color: 'var(--muted-foreground)',
} as const

export const formInputStyle = {
  width: '100%',
  padding: '11px 12px',
  borderRadius: 8,
  border: '1px solid var(--border)',
  background: 'var(--background)',
  color: 'var(--foreground)',
  fontSize: 14,
  marginTop: 6,
  minHeight: 44,
} as const

export function formPrimaryButtonStyle(disabled: boolean) {
  return {
    padding: '11px 18px',
    borderRadius: 8,
    border: 'none' as const,
    background: disabled ? 'var(--button-disabled)' : 'var(--accent)',
    color: '#fff',
    cursor: disabled ? 'not-allowed' : 'pointer',
    fontWeight: 600,
    fontSize: 14,
    minHeight: 44,
    opacity: disabled ? 0.85 : 1,
  } as const
}

export function FormSuccessMessage({ message }: { message: string | null }) {
  if (!message) {
    return null
  }

  return (
    <p style={formSuccessStyle} role="status">
      {message}
    </p>
  )
}

export function FormErrorMessage({ message }: { message: string | null }) {
  if (!message) {
    return null
  }

  return (
    <p style={formErrorStyle} role="alert">
      {message}
    </p>
  )
}

export function FormLoadingMessage({ message = 'Loading…' }: { message?: string }) {
  return <p style={formLoadingStyle}>{message}</p>
}
