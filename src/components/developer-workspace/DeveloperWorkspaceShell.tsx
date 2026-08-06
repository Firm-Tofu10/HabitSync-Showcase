'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { CSSProperties, ReactNode } from 'react'

import { DEVELOPER_WORKSPACE_NAV } from '@/lib/developer-workspace'

const shellStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'minmax(200px, 240px) minmax(0, 1fr)',
  minHeight: '100vh',
  background: 'var(--background)',
  color: 'var(--foreground)',
}

const sidebarStyle: CSSProperties = {
  borderRight: '1px solid var(--border)',
  padding: '16px 14px',
  background: 'color-mix(in srgb, var(--surface-muted) 70%, var(--background))',
  display: 'flex',
  flexDirection: 'column',
  gap: 14,
}

const mainStyle: CSSProperties = {
  padding: '24px 28px 48px',
  maxWidth: 1100,
  width: '100%',
}

const linkBase: CSSProperties = {
  display: 'block',
  padding: '8px 10px',
  borderRadius: 8,
  textDecoration: 'none',
  fontSize: 13,
  lineHeight: 1.35,
}

export function DeveloperWorkspaceShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()

  return (
    <div style={shellStyle} data-developer-workspace="true">
      <aside style={sidebarStyle} aria-label="Developer Workspace">
        <Link
          href="/"
          style={{
            ...linkBase,
            fontWeight: 700,
            color: 'var(--foreground)',
            border: '1px solid color-mix(in srgb, var(--accent) 30%, var(--border))',
            background: 'color-mix(in srgb, var(--accent) 10%, transparent)',
          }}
        >
          ← Return to HabitSync
        </Link>

        <div>
          <div
            style={{
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: 'var(--muted-foreground)',
            }}
          >
            HabitSync
          </div>
          <div style={{ fontSize: 18, fontWeight: 700, marginTop: 4 }}>Developer Workspace</div>
          <p style={{ margin: '8px 0 0', fontSize: 12, color: 'var(--muted-foreground)', lineHeight: 1.4 }}>
            Internal engineering observability. Not part of the product UX.
          </p>
        </div>

        <nav aria-label="Workspace modules" style={{ display: 'grid', gap: 4 }}>
          {DEVELOPER_WORKSPACE_NAV.map((item) => {
            const active =
              item.href === '/developer'
                ? pathname === '/developer'
                : pathname === item.href || pathname.startsWith(`${item.href}/`)
            return (
              <Link
                key={item.id}
                href={item.href}
                title={item.description}
                style={{
                  ...linkBase,
                  background: active
                    ? 'color-mix(in srgb, var(--accent) 14%, transparent)'
                    : 'transparent',
                  color: active ? 'var(--foreground)' : 'var(--muted-foreground)',
                  fontWeight: active ? 650 : 500,
                  border: active
                    ? '1px solid color-mix(in srgb, var(--accent) 28%, var(--border))'
                    : '1px solid transparent',
                }}
              >
                {item.label}
              </Link>
            )
          })}
        </nav>
      </aside>

      <main style={mainStyle}>{children}</main>
    </div>
  )
}

export function DeveloperModuleHeader({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <header style={{ marginBottom: 24 }}>
      <h1 style={{ margin: 0, fontSize: 26, letterSpacing: '-0.02em' }}>{title}</h1>
      <p style={{ margin: '8px 0 0', color: 'var(--muted-foreground)', maxWidth: 720, lineHeight: 1.5 }}>
        {description}
      </p>
    </header>
  )
}

export function DeveloperPanel({
  title,
  children,
  style,
}: {
  title?: string
  children: ReactNode
  style?: CSSProperties
}) {
  return (
    <section
      style={{
        border: '1px solid var(--border)',
        borderRadius: 12,
        background: 'var(--surface)',
        padding: 16,
        ...style,
      }}
    >
      {title ? (
        <h2
          style={{
            margin: '0 0 12px',
            fontSize: 13,
            fontWeight: 700,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
            color: 'var(--muted-foreground)',
          }}
        >
          {title}
        </h2>
      ) : null}
      {children}
    </section>
  )
}

export function StatusPill({
  label,
  tone = 'neutral',
}: {
  label: string
  tone?: 'neutral' | 'good' | 'warn' | 'bad' | 'accent'
}) {
  const colors: Record<string, string> = {
    neutral: 'var(--muted-foreground)',
    good: '#16a34a',
    warn: '#d97706',
    bad: '#dc2626',
    accent: 'var(--accent)',
  }
  const color = colors[tone] ?? colors.neutral
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '2px 8px',
        borderRadius: 999,
        fontSize: 11,
        fontWeight: 700,
        letterSpacing: '0.03em',
        textTransform: 'uppercase',
        color,
        border: `1px solid color-mix(in srgb, ${color} 35%, var(--border))`,
        background: `color-mix(in srgb, ${color} 10%, transparent)`,
      }}
    >
      {label}
    </span>
  )
}

export function JsonBlock({ value }: { value: unknown }) {
  return (
    <pre
      style={{
        margin: 0,
        padding: 12,
        borderRadius: 8,
        background: 'var(--background)',
        border: '1px solid var(--border)',
        fontSize: 11,
        lineHeight: 1.45,
        overflow: 'auto',
        maxHeight: 420,
        fontFamily: 'var(--font-geist-mono), ui-monospace, monospace',
      }}
    >
      {JSON.stringify(value, null, 2)}
    </pre>
  )
}

/** Collapsed-by-default raw contract viewer. */
export function ExpandableRaw({
  label,
  value,
}: {
  label: string
  value: unknown
}) {
  return (
    <details
      style={{
        border: '1px solid var(--border)',
        borderRadius: 8,
        background: 'var(--background)',
        padding: '8px 10px',
      }}
    >
      <summary
        style={{
          cursor: 'pointer',
          fontSize: 12,
          fontWeight: 650,
          color: 'var(--muted-foreground)',
          userSelect: 'none',
        }}
      >
        {label}
      </summary>
      <div style={{ marginTop: 10 }}>
        <JsonBlock value={value} />
      </div>
    </details>
  )
}

export function SummaryGrid({
  rows,
}: {
  rows: readonly { label: string; value: string | number | null | undefined }[]
}) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(120px, 160px) 1fr',
        gap: '8px 12px',
        fontSize: 13,
      }}
    >
      {rows.map((row) => (
        <div key={row.label} style={{ display: 'contents' }}>
          <span style={{ color: 'var(--muted-foreground)' }}>{row.label}</span>
          <span style={{ fontWeight: 600, wordBreak: 'break-word' }}>
            {row.value == null || row.value === '' ? '—' : String(row.value)}
          </span>
        </div>
      ))}
    </div>
  )
}

export function FlowArrow() {
  return (
    <div
      aria-hidden
      style={{
        textAlign: 'center',
        color: 'var(--muted-foreground)',
        fontSize: 18,
        lineHeight: 1,
        padding: '2px 0',
      }}
    >
      ↓
    </div>
  )
}

export function ProgressBar({
  value,
  label,
}: {
  /** 0–1 */
  value: number
  label?: string
}) {
  const pct = Math.max(0, Math.min(100, Math.round(value * 100)))
  return (
    <div>
      {label ? (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 12,
            marginBottom: 4,
            color: 'var(--muted-foreground)',
          }}
        >
          <span>{label}</span>
          <span style={{ fontVariantNumeric: 'tabular-nums' }}>{pct}%</span>
        </div>
      ) : null}
      <div
        style={{
          height: 8,
          borderRadius: 999,
          background: 'var(--border)',
          overflow: 'hidden',
        }}
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          style={{
            width: `${pct}%`,
            height: '100%',
            background: 'var(--accent)',
            borderRadius: 999,
          }}
        />
      </div>
    </div>
  )
}

export function ContractDocLink({ label, path }: { label: string; path: string }) {
  return (
    <p style={{ margin: '10px 0 0', fontSize: 12, color: 'var(--muted-foreground)' }}>
      Contract:{' '}
      <code title={path} style={{ fontSize: 11 }}>
        {label}
      </code>{' '}
      <span style={{ opacity: 0.8 }}>({path})</span>
    </p>
  )
}
