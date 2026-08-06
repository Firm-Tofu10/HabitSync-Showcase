'use client'

import { useMemo, useState } from 'react'

import {
  DeveloperModuleHeader,
  DeveloperPanel,
  StatusPill,
} from '@/components/developer-workspace/DeveloperWorkspaceShell'
import {
  getEngineeringSummary,
  type IssueSeverity,
  type KnownIssue,
  type KnownIssueSystem,
} from '@/lib/developer-workspace'

const SEVERITIES: IssueSeverity[] = ['critical', 'high', 'medium', 'low']
const STATUSES = ['open', 'watching', 'mitigated'] as const

const toneForSeverity = {
  critical: 'bad',
  high: 'warn',
  medium: 'accent',
  low: 'neutral',
} as const

function IssueCard({ issue, labels }: { issue: KnownIssue; labels: ReturnType<typeof getEngineeringSummary>['labels'] }) {
  return (
    <div
      style={{
        padding: 12,
        borderRadius: 8,
        border: '1px solid var(--border)',
        background: 'var(--background)',
      }}
    >
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
        <StatusPill label={issue.severity} tone={toneForSeverity[issue.severity]} />
        <StatusPill label={labels.issueStatus(issue.status)} tone="neutral" />
        <StatusPill label={issue.system} tone="accent" />
      </div>
      <strong style={{ fontSize: 14 }}>{issue.title}</strong>
      <p style={{ margin: '6px 0 0', fontSize: 13, lineHeight: 1.5, color: 'var(--muted-foreground)' }}>
        {issue.summary}
      </p>
      <p style={{ margin: '6px 0 0', fontSize: 11, color: 'var(--muted-foreground)' }}>
        <code>{issue.area}</code>
      </p>
    </div>
  )
}

export default function DeveloperKnownIssuesPage() {
  const summary = getEngineeringSummary()
  const [groupBy, setGroupBy] = useState<'severity' | 'system' | 'status'>('severity')

  const sections = useMemo(() => {
    if (groupBy === 'system') {
      return (Object.keys(summary.issuesBySystem) as KnownIssueSystem[])
        .map((system) => ({
          key: system,
          title: system,
          issues: summary.issuesBySystem[system],
        }))
        .filter((section) => section.issues.length > 0)
    }
    if (groupBy === 'status') {
      return STATUSES.map((status) => ({
        key: status,
        title: summary.labels.issueStatus(status),
        issues: summary.issuesByStatus[status],
      })).filter((section) => section.issues.length > 0)
    }
    return SEVERITIES.map((severity) => ({
      key: severity,
      title: severity,
      issues: summary.issuesBySeverity[severity],
    }))
  }, [groupBy, summary])

  return (
    <>
      <DeveloperModuleHeader
        title="Known Issues"
        description="Grouped from Engineering Summary by severity, system, or status."
      />

      <DeveloperPanel style={{ marginBottom: 16 }}>
        <label style={{ fontSize: 13, display: 'inline-flex', gap: 8, alignItems: 'center' }}>
          Group by
          <select
            value={groupBy}
            onChange={(event) =>
              setGroupBy(event.target.value as 'severity' | 'system' | 'status')
            }
            style={{
              padding: '6px 8px',
              borderRadius: 8,
              border: '1px solid var(--border)',
              background: 'var(--background)',
              color: 'var(--foreground)',
            }}
          >
            <option value="severity">Severity</option>
            <option value="system">Affected system</option>
            <option value="status">Status</option>
          </select>
        </label>
        <p style={{ margin: '8px 0 0', fontSize: 12, color: 'var(--muted-foreground)' }}>
          {summary.openIssueCount} open · {summary.knownIssues.length} total
        </p>
      </DeveloperPanel>

      <div style={{ display: 'grid', gap: 16 }}>
        {sections.map((section) => (
          <DeveloperPanel key={section.key} title={section.title}>
            {section.issues.length === 0 ? (
              <p style={{ margin: 0, fontSize: 13, color: 'var(--muted-foreground)' }}>
                None listed.
              </p>
            ) : (
              <div style={{ display: 'grid', gap: 12 }}>
                {section.issues.map((issue) => (
                  <IssueCard key={issue.id} issue={issue} labels={summary.labels} />
                ))}
              </div>
            )}
          </DeveloperPanel>
        ))}
      </div>
    </>
  )
}
