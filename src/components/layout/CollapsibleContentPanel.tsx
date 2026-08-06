'use client'

import { useState, type CSSProperties, type ReactNode } from 'react'

const panelStyle: CSSProperties = {
  marginTop: 14,
  padding: '14px 16px',
  border: '1px solid var(--border)',
  borderRadius: 10,
  color: 'var(--foreground)',
  background: 'var(--surface-muted)',
}

const toggleStyle: CSSProperties = {
  padding: '4px 10px',
  borderRadius: 6,
  border: '1px solid var(--border)',
  background: 'var(--surface-muted)',
  color: 'var(--foreground)',
  cursor: 'pointer',
  fontSize: 12,
  fontWeight: 600,
}

export function CollapsibleContentPanel({
  title,
  description,
  children,
  defaultExpanded = true,
  style,
}: {
  title: string
  description?: string
  children: ReactNode
  defaultExpanded?: boolean
  style?: CSSProperties
}) {
  const [expanded, setExpanded] = useState(defaultExpanded)

  return (
    <section style={{ ...panelStyle, ...style }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-start',
          gap: '10px 12px',
          marginBottom: expanded ? 16 : 0,
        }}
      >
        <button
          type="button"
          aria-expanded={expanded}
          aria-label={`${expanded ? 'Collapse' : 'Expand'} ${title}`}
          onClick={() => setExpanded((current) => !current)}
          style={toggleStyle}
        >
          {expanded ? '▼' : '▶'}
        </button>
        <div style={{ flex: '1 1 220px', minWidth: 0 }}>
          <h2 style={{ margin: '0 0 6px', fontSize: 16 }}>{title}</h2>
          {description && (
            <p
              style={{
                margin: 0,
                fontSize: 14,
                color: 'var(--muted-foreground)',
              }}
            >
              {description}
            </p>
          )}
        </div>
      </div>
      {expanded && children}
    </section>
  )
}
