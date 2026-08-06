import Link from 'next/link'

import {
  DeveloperModuleHeader,
  DeveloperPanel,
  ProgressBar,
  StatusPill,
} from '@/components/developer-workspace/DeveloperWorkspaceShell'
import { getEngineeringSummary } from '@/lib/developer-workspace'

const healthTone = {
  healthy: 'good',
  watch: 'warn',
  attention: 'bad',
} as const

export default function DeveloperWorkspaceOverviewPage() {
  const summary = getEngineeringSummary()
  const { roadmap, readinessCounts, milestone, architectureHealth, labels, nav } = summary
  const attentionTasks = [
    ...summary.readinessByStatus.outstanding,
    ...summary.readinessByStatus.blocked,
  ]

  return (
    <>
      <DeveloperModuleHeader
        title="Engineering Platform"
        description="Authoritative engineering observability. Pages consume Engineering Summary — they do not own engineering state."
      />

      <p style={{ margin: '0 0 16px', fontSize: 12, color: 'var(--muted-foreground)' }}>
        Planning authority during migration: <code>{summary.planningAuthority}</code>
      </p>

      <div
        style={{
          display: 'grid',
          gap: 12,
          gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
          marginBottom: 16,
        }}
      >
        <DeveloperPanel title="Initiatives">
          <div style={{ fontSize: 28, fontWeight: 700 }}>{roadmap.initiativeCounts.total}</div>
          <p style={{ margin: '6px 0 0', fontSize: 12, color: 'var(--muted-foreground)' }}>
            {roadmap.initiativeCounts.active} active · {roadmap.initiativeCounts.blocked} blocked
          </p>
        </DeveloperPanel>
        <DeveloperPanel title="Roadmap progress">
          <ProgressBar value={roadmap.averageProgress} label="Average completion" />
        </DeveloperPanel>
        <DeveloperPanel title="Product Readiness">
          <ProgressBar value={readinessCounts.completionRate} label="Tasks completed" />
          <p style={{ margin: '8px 0 0', fontSize: 12, color: 'var(--muted-foreground)' }}>
            {readinessCounts.done}/{readinessCounts.total} done
          </p>
        </DeveloperPanel>
        <DeveloperPanel title="Open issues">
          <div style={{ fontSize: 28, fontWeight: 700 }}>{summary.openIssueCount}</div>
          <p style={{ margin: '6px 0 0', fontSize: 12, color: 'var(--muted-foreground)' }}>
            {summary.knownIssues.length} total tracked
          </p>
        </DeveloperPanel>
      </div>

      <DeveloperPanel title="Architecture Health" style={{ marginBottom: 16 }}>
        <div style={{ display: 'grid', gap: 10 }}>
          {architectureHealth.map((signal) => (
            <div
              key={signal.id}
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(160px, 220px) 1fr',
                gap: 12,
                alignItems: 'start',
                padding: '10px 12px',
                borderRadius: 8,
                border: '1px solid var(--border)',
                background: 'var(--background)',
              }}
            >
              <div style={{ display: 'grid', gap: 6 }}>
                <strong style={{ fontSize: 13 }}>{signal.label}</strong>
                <StatusPill
                  label={labels.healthSignal(signal.status)}
                  tone={healthTone[signal.status]}
                />
              </div>
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.45, color: 'var(--muted-foreground)' }}>
                {signal.detail}
              </p>
            </div>
          ))}
        </div>
      </DeveloperPanel>

      <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
        <DeveloperPanel title="Current milestone">
          <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
            <StatusPill label={milestone.name} tone="accent" />
            <StatusPill label={milestone.phase} tone="neutral" />
          </div>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>{milestone.summary}</p>
          <Link href="/developer/milestone" style={{ display: 'inline-block', marginTop: 12, fontSize: 13 }}>
            Open milestone →
          </Link>
        </DeveloperPanel>

        <DeveloperPanel title="Active initiatives">
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14, lineHeight: 1.55 }}>
            {roadmap.activeInitiatives.map((item) => (
              <li key={item.id}>{item.title}</li>
            ))}
          </ul>
          <Link href="/developer/roadmap" style={{ display: 'inline-block', marginTop: 12, fontSize: 13 }}>
            Open roadmap →
          </Link>
        </DeveloperPanel>

        <DeveloperPanel title="Readiness attention">
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14, lineHeight: 1.55 }}>
            {attentionTasks.map((task) => (
              <li key={task.id}>
                {task.title}{' '}
                <StatusPill
                  label={labels.readinessStatus(task.status)}
                  tone={task.status === 'blocked' ? 'warn' : 'neutral'}
                />
              </li>
            ))}
          </ul>
          <Link
            href="/developer/product-readiness"
            style={{ display: 'inline-block', marginTop: 12, fontSize: 13 }}
          >
            Open Product Readiness →
          </Link>
        </DeveloperPanel>
      </div>

      <DeveloperPanel title="Modules" style={{ marginTop: 16 }}>
        <div style={{ display: 'grid', gap: 8 }}>
          {nav
            .filter((item) => item.id !== 'overview')
            .map((item) => (
              <Link
                key={item.id}
                href={item.href}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '180px 1fr',
                  gap: 12,
                  padding: '10px 12px',
                  borderRadius: 8,
                  border: '1px solid var(--border)',
                  textDecoration: 'none',
                  color: 'inherit',
                  background: 'var(--background)',
                }}
              >
                <strong style={{ fontSize: 13 }}>{item.label}</strong>
                <span style={{ fontSize: 13, color: 'var(--muted-foreground)' }}>
                  {item.description}
                </span>
              </Link>
            ))}
        </div>
      </DeveloperPanel>
    </>
  )
}
