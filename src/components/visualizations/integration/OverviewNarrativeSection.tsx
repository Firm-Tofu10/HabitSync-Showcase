'use client'

import type { CSSProperties, ReactNode } from 'react'

export type OverviewNarrativeSectionId =
  | 'current-state'
  | 'why'
  | 'performance'
  | 'long-term-development'
  | 'coaching'

const SECTION_COPY: Record<
  OverviewNarrativeSectionId,
  { title: string; question: string }
> = {
  'current-state': {
    title: 'Current State',
    question: 'How am I doing right now?',
  },
  why: {
    title: 'Why',
    question: 'Why does the system believe this?',
  },
  performance: {
    title: 'Performance',
    question: 'How have I been performing recently?',
  },
  'long-term-development': {
    title: 'Long-Term Development',
    question: 'What capability am I building?',
  },
  coaching: {
    title: 'Coaching',
    question: 'What should I do next, and why?',
  },
}

const sectionStyle: CSSProperties = {
  display: 'grid',
  gap: 12,
  padding: '4px 0 8px',
  borderTop: '1px solid var(--border, rgba(127,127,127,0.25))',
}

const headerStyle: CSSProperties = {
  display: 'grid',
  gap: 2,
}

const titleStyle: CSSProperties = {
  margin: 0,
  fontSize: 14,
  fontWeight: 650,
  letterSpacing: '0.02em',
  textTransform: 'uppercase',
  color: 'var(--muted-foreground, #6b7280)',
}

const questionStyle: CSSProperties = {
  margin: 0,
  fontSize: 15,
  fontWeight: 600,
  color: 'var(--foreground, inherit)',
}

/**
 * Shared Overview information-architecture section.
 * Presentation only — does not change engines or analytics contracts.
 */
export function OverviewNarrativeSection({
  id,
  children,
  first = false,
  dense = false,
}: {
  id: OverviewNarrativeSectionId
  children: ReactNode
  /** Omit top border on the first visible section */
  first?: boolean
  /** Tighter vertical rhythm for dense Overview compositions (e.g. Aim) */
  dense?: boolean
}) {
  const copy = SECTION_COPY[id]
  const gap = dense ? 8 : 12
  const padBottom = dense ? 4 : 8

  return (
    <section
      aria-labelledby={`overview-section-${id}`}
      style={{
        ...sectionStyle,
        gap,
        paddingBottom: padBottom,
        ...(first ? { borderTop: 'none', paddingTop: 0 } : null),
      }}
    >
      <header style={headerStyle}>
        <p id={`overview-section-${id}`} style={{ ...titleStyle, fontSize: dense ? 12 : 14 }}>
          {copy.title}
        </p>
        <p style={{ ...questionStyle, fontSize: dense ? 14 : 15 }}>{copy.question}</p>
      </header>
      <div style={{ display: 'grid', gap }}>{children}</div>
    </section>
  )
}
