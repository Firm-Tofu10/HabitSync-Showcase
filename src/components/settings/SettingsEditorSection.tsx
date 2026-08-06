import type { ReactNode } from 'react'

const sectionStyle = {
  padding: 20,
  borderRadius: 10,
  border: '1px solid var(--border)',
  background: 'var(--surface-muted)',
  marginBottom: 24,
} as const

const titleStyle = {
  marginTop: 0,
  marginBottom: 6,
  fontSize: 16,
  fontWeight: 700,
} as const

const descriptionStyle = {
  marginTop: 0,
  marginBottom: 16,
  fontSize: 13,
  lineHeight: 1.5,
  color: 'var(--muted-foreground)',
} as const

const summaryStyle = {
  marginTop: 0,
  marginBottom: 16,
  padding: '10px 12px',
  borderRadius: 8,
  border: '1px solid var(--border)',
  background: 'var(--surface)',
  fontSize: 13,
  fontWeight: 600,
} as const

type SettingsEditorSectionProps = {
  title: string
  description?: string
  summary?: string
  children: ReactNode
}

export function SettingsEditorSection({
  title,
  description,
  summary,
  children,
}: SettingsEditorSectionProps) {
  return (
    <section style={sectionStyle}>
      <h3 style={titleStyle}>{title}</h3>
      {description ? <p style={descriptionStyle}>{description}</p> : null}
      {summary ? <p style={summaryStyle}>{summary}</p> : null}
      {children}
    </section>
  )
}

type SettingsFieldGroupProps = {
  legend: string
  helper?: string
  children: ReactNode
}

export function SettingsFieldGroup({ legend, helper, children }: SettingsFieldGroupProps) {
  return (
    <fieldset style={{ border: 'none', padding: 0, margin: '0 0 20px' }}>
      <legend style={{ fontSize: 14, fontWeight: 600, marginBottom: helper ? 4 : 8 }}>{legend}</legend>
      {helper ? (
        <p style={{ margin: '0 0 10px', fontSize: 12, lineHeight: 1.45, color: 'var(--muted-foreground)' }}>
          {helper}
        </p>
      ) : null}
      {children}
    </fieldset>
  )
}

type SettingsAdvancedSectionProps = {
  title: string
  children: ReactNode
}

export function SettingsAdvancedSection({ title, children }: SettingsAdvancedSectionProps) {
  return (
    <details
      style={{
        marginBottom: 16,
        padding: '12px 14px',
        borderRadius: 8,
        border: '1px solid var(--border)',
        background: 'var(--surface)',
      }}
    >
      <summary style={{ fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>{title}</summary>
      <div style={{ marginTop: 12 }}>{children}</div>
    </details>
  )
}

export const settingsActionButtonStyle = {
  padding: '7px 14px',
  borderRadius: 6,
  border: 'none' as const,
  cursor: 'pointer',
  fontSize: 13,
  fontWeight: 600,
} as const

export const settingsFeedbackStyle = {
  marginTop: 10,
  fontSize: 13,
} as const
