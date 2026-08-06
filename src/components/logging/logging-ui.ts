/** Shared logging UI tokens — presentation only. */
export const loggingDisclosureButtonStyle = {
  padding: 0,
  border: 'none',
  background: 'transparent',
  color: 'var(--muted-foreground)',
  fontSize: 13,
  cursor: 'pointer',
  textDecoration: 'underline',
} as const

export const loggingPrimaryButtonStyle = (disabled: boolean) =>
  ({
    padding: '10px 16px',
    borderRadius: 8,
    border: 'none',
    background: 'var(--accent)',
    color: '#fff',
    cursor: disabled ? 'not-allowed' : 'pointer',
    fontWeight: 600,
    fontSize: 14,
    opacity: disabled ? 0.6 : 1,
  }) as const

export const loggingErrorStyle = {
  margin: '10px 0 0',
  fontSize: 13,
  color: 'var(--destructive, #c00)',
} as const

export const loggingSuccessStyle = {
  margin: '10px 0 0',
  fontSize: 13,
  color: 'var(--success, #15803d)',
  fontWeight: 600,
} as const
