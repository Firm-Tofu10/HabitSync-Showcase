'use client'

import type { LogDisplayRecord } from '@/lib/analytics/types'
import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import type { Database } from '@/lib/database.types'
import { getEngineeringSummary } from '@/lib/developer-workspace'

import {
  ContractDocLink,
  DeveloperPanel,
  ExpandableRaw,
  StatusPill,
  SummaryGrid,
} from './DeveloperWorkspaceShell'

type HabitRow = Database['public']['Tables']['habits']['Row']

function formatTrend(trend: HabitPlatformSummary['habitHealth']['trend']): string {
  if (!trend) return '—'
  const direction = trend.direction ?? 'unknown'
  const delta = typeof trend.delta30d === 'number' ? ` (Δ30d ${trend.delta30d})` : ''
  return `${direction}${delta}`
}

function majorHealthFactors(summary: HabitPlatformSummary): string {
  const risks = summary.habitHealth.riskIndicators ?? []
  if (risks.length === 0) {
    return 'None flagged'
  }
  return risks
    .slice(0, 4)
    .map((risk) => `${risk.severity}: ${risk.messageKey || risk.id}`)
    .join(', ')
}

export function EngineInspectorSummary({ summary }: { summary: HabitPlatformSummary }) {
  const shared = summary.sharedPresentation
  const streak = summary.habitConsistency.consistencyStreak
  const opportunity = shared.streak.opportunityProgress
  const contracts = getEngineeringSummary().inspectorContractLinks

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <DeveloperPanel title="Health">
        <SummaryGrid
          rows={[
            { label: 'Score', value: summary.habitHealth.healthScore },
            { label: 'State', value: shared.healthStateLabel },
            { label: 'Trend', value: formatTrend(summary.habitHealth.trend) },
            {
              label: 'Confidence',
              value: `${summary.habitHealth.confidence} (${summary.habitHealth.confidenceLevel})`,
            },
            { label: 'Major factors', value: majorHealthFactors(summary) },
          ]}
        />
        <ContractDocLink label={contracts.health.label} path={contracts.health.path} />
        <div style={{ marginTop: 12 }}>
          <ExpandableRaw label="▼ Raw Engine Contract — Health" value={summary.habitHealth} />
        </div>
      </DeveloperPanel>

      <DeveloperPanel title="Consistency">
        <SummaryGrid
          rows={[
            {
              label: 'Current streak',
              value: shared.streak.compactLabel,
            },
            {
              label: 'Longest streak',
              value:
                streak?.longestStreak != null
                  ? `${streak.longestStreak} (${streak.frequency})`
                  : summary.habitConsistency.longestStreak,
            },
            {
              label: 'Attendance (30d)',
              value: shared.consistencyRateLabel,
            },
            {
              label: 'Current opportunity',
              value: opportunity
                ? `${opportunity.label} · ${opportunity.blocks}`
                : streak
                  ? `${streak.frequency} · target ${streak.targetCount}`
                  : '—',
            },
            {
              label: 'Window satisfied',
              value:
                streak?.currentWindowSatisfied == null
                  ? '—'
                  : streak.currentWindowSatisfied
                    ? 'Yes'
                    : 'No',
            },
            {
              label: 'Vacation windows excluded',
              value: streak?.vacationWindowsExcluded ?? '—',
            },
          ]}
        />
        <ContractDocLink label={contracts.consistency.label} path={contracts.consistency.path} />
        <div style={{ marginTop: 12 }}>
          <ExpandableRaw
            label="▼ Raw Engine Contract — Consistency"
            value={summary.habitConsistency}
          />
        </div>
      </DeveloperPanel>

      <DeveloperPanel title="Performance">
        <SummaryGrid
          rows={[
            { label: 'Form label', value: shared.formLabel },
            {
              label: 'Dominant form',
              value: summary.habitPerformance.dominantFormStatus ?? '—',
            },
            { label: 'Form description', value: shared.formDescription },
          ]}
        />
        <div style={{ marginTop: 12 }}>
          <ExpandableRaw
            label="▼ Raw Engine Contract — Performance"
            value={summary.habitPerformance}
          />
        </div>
      </DeveloperPanel>

      <DeveloperPanel title="Readiness">
        <SummaryGrid
          rows={[
            { label: 'Score', value: shared.readinessScore },
            { label: 'State', value: shared.readinessStateLabel },
            { label: 'Confidence', value: summary.habitReadiness.confidence },
          ]}
        />
        <div style={{ marginTop: 12 }}>
          <ExpandableRaw
            label="▼ Raw Engine Contract — Readiness"
            value={summary.habitReadiness}
          />
        </div>
      </DeveloperPanel>

      <DeveloperPanel title="Coaching">
        <SummaryGrid
          rows={[
            { label: 'Primary summary', value: shared.coachingPrimarySummary },
            { label: 'Focus', value: shared.coachingFocus ?? shared.focusLine },
            { label: 'State label', value: summary.coaching.stateLabel },
          ]}
        />
        <div style={{ marginTop: 12 }}>
          <ExpandableRaw
            label="▼ Raw Engine Contract — Coaching"
            value={summary.habitCoaching}
          />
        </div>
      </DeveloperPanel>

      <DeveloperPanel title="Platform Summary — Shared Presentation">
        <SummaryGrid
          rows={[
            { label: 'Health', value: shared.healthStateLabel },
            { label: 'Consistency', value: shared.consistencyRateLabel },
            { label: 'Streak', value: shared.streak.levels.map((l) => l.label).join(' · ') || shared.streak.compactLabel },
            { label: 'Habit Day', value: shared.habitDayLabel },
            { label: 'Focus line', value: shared.focusLine },
            { label: 'Readiness', value: shared.readinessStateLabel },
          ]}
        />
        <ContractDocLink
          label={contracts.platformSummary.label}
          path={contracts.platformSummary.path}
        />
        <div style={{ marginTop: 12 }}>
          <ExpandableRaw label="▼ Raw Platform Summary — sharedPresentation" value={shared} />
        </div>
      </DeveloperPanel>
    </div>
  )
}

export function HabitInspectorSummary({
  habit,
  summary,
}: {
  habit: HabitRow
  summary: HabitPlatformSummary
}) {
  const shared = summary.sharedPresentation
  const contracts = getEngineeringSummary().inspectorContractLinks
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <DeveloperPanel title="Habit identity">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
          <StatusPill label={summary.archetypeId} tone="accent" />
          <StatusPill label={summary.archetypeName} tone="neutral" />
        </div>
        <SummaryGrid
          rows={[
            { label: 'Name', value: habit.name },
            { label: 'Habit ID', value: habit.id },
            { label: 'Category', value: habit.category },
            { label: 'Created', value: habit.created_at?.slice(0, 10) },
            {
              label: 'Checkoff outcome',
              value: summary.checkoffDayOutcome ?? '—',
            },
          ]}
        />
        <div style={{ marginTop: 12 }}>
          <ExpandableRaw
            label="▼ Raw configuration — archetype_config"
            value={habit.archetype_config}
          />
        </div>
      </DeveloperPanel>

      <DeveloperPanel title="Shared Presentation">
        <SummaryGrid
          rows={[
            { label: 'Health score', value: shared.healthScore },
            { label: 'Health state', value: shared.healthStateLabel },
            { label: 'Consistency', value: shared.consistencyRateLabel },
            { label: 'Streak', value: shared.streak.compactLabel },
            { label: 'Hierarchy', value: shared.streak.levels.map((l) => l.label).join(' · ') || '—' },
            { label: 'Habit Day', value: shared.habitDayLabel },
            { label: 'Form', value: shared.formLabel },
            { label: 'Focus', value: shared.focusLine },
            { label: 'Shared Streak', value: shared.sharedStreak?.compactLabel },
          ]}
        />
        <ContractDocLink
          label={contracts.platformSummary.label}
          path={contracts.platformSummary.path}
        />
        <div style={{ marginTop: 12 }}>
          <ExpandableRaw label="▼ Raw Platform Summary — sharedPresentation" value={shared} />
        </div>
      </DeveloperPanel>

      <DeveloperPanel title="Activity & fulfillment">
        <SummaryGrid
          rows={[
            { label: 'Activity title', value: summary.activitySummary.title },
            { label: 'Week count', value: summary.activitySummary.weekCount },
            { label: 'Current streak (activity)', value: summary.activitySummary.currentStreak },
            {
              label: 'AF cluster',
              value: summary.alternativeFulfillment?.clusterLabel,
            },
            {
              label: 'AF satisfied',
              value:
                summary.alternativeFulfillment?.satisfied == null
                  ? '—'
                  : summary.alternativeFulfillment.satisfied
                    ? 'Yes'
                    : 'No',
            },
          ]}
        />
        <div style={{ marginTop: 12, display: 'grid', gap: 8 }}>
          <ExpandableRaw label="▼ Raw activitySummary" value={summary.activitySummary} />
          <ExpandableRaw
            label="▼ Raw alternativeFulfillment"
            value={summary.alternativeFulfillment ?? null}
          />
        </div>
      </DeveloperPanel>

      <DeveloperPanel title="Engine outputs (via Platform Summary)">
        <p style={{ margin: '0 0 10px', fontSize: 13, color: 'var(--muted-foreground)' }}>
          Authoritative contracts only — no recalculation in this workspace.
        </p>
        <ExpandableRaw
          label="▼ Raw Platform Summary — engine bundle"
          value={{
            habitHealth: summary.habitHealth,
            habitConsistency: summary.habitConsistency,
            habitPerformance: summary.habitPerformance,
            habitReadiness: summary.habitReadiness,
            trainingIntent: summary.trainingIntent,
            coaching: summary.coaching,
            checkoffDayOutcome: summary.checkoffDayOutcome ?? null,
          }}
        />
      </DeveloperPanel>
    </div>
  )
}

export function LoggingInspectorSummary({
  summary,
  logs,
}: {
  summary: HabitPlatformSummary | null
  logs: readonly LogDisplayRecord[]
}) {
  const recent = logs.slice(0, 12)
  const sources = [...new Set(logs.map((log) => log.source).filter(Boolean))]
  const importedCount = logs.filter((log) => log.isImported).length

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <DeveloperPanel title="Logging overview">
        <SummaryGrid
          rows={[
            { label: 'Log count', value: logs.length },
            { label: 'Imported', value: importedCount },
            { label: 'Sources', value: sources.join(', ') || '—' },
            {
              label: 'Latest Habit Day',
              value: logs[0]?.date,
            },
            {
              label: 'Latest performedAt',
              value: logs[0]?.performedAt,
            },
          ]}
        />
      </DeveloperPanel>

      {summary ? (
        <DeveloperPanel title="Opportunity / streak (from Platform Summary)">
          <SummaryGrid
            rows={[
              { label: 'Compact streak', value: summary.sharedPresentation.streak.compactLabel },
              {
                label: 'Hierarchy',
                value:
                  summary.sharedPresentation.streak.levels.map((l) => l.label).join(' · ') || '—',
              },
              {
                label: 'Opportunity',
                value: summary.sharedPresentation.streak.opportunityProgress?.label,
              },
              {
                label: 'Active streak',
                value: summary.habitConsistency.currentStreak,
              },
              {
                label: 'Shared Streak',
                value: summary.sharedPresentation.sharedStreak?.compactLabel,
              },
            ]}
          />
          <div style={{ marginTop: 12 }}>
            <ExpandableRaw
              label="▼ Raw streak / opportunity presentation"
              value={{
                streak: summary.sharedPresentation.streak,
                sharedStreak: summary.sharedPresentation.sharedStreak,
                consistencyStreak: summary.habitConsistency.consistencyStreak ?? null,
                currentStreak: summary.habitConsistency.currentStreak,
              }}
            />
          </div>
        </DeveloperPanel>
      ) : null}

      <DeveloperPanel title="Recent timeline">
        {recent.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13, color: 'var(--muted-foreground)' }}>No logs.</p>
        ) : (
          <div style={{ display: 'grid', gap: 6 }}>
            {recent.map((log) => (
              <div
                key={log.logId}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '90px 1fr auto',
                  gap: 10,
                  fontSize: 12,
                  padding: '6px 8px',
                  borderRadius: 6,
                  border: '1px solid var(--border)',
                  background: 'var(--background)',
                }}
              >
                <code>{log.date}</code>
                <span style={{ color: 'var(--muted-foreground)' }}>
                  {log.source}
                  {log.isImported ? ' · imported' : ''}
                </span>
                <span style={{ color: 'var(--muted-foreground)', fontVariantNumeric: 'tabular-nums' }}>
                  {log.performedAt?.slice(11, 19) || '—'}
                </span>
              </div>
            ))}
          </div>
        )}
        <div style={{ marginTop: 12 }}>
          <ExpandableRaw
            label="▼ Raw Logging Evidence (up to 80)"
            value={logs.slice(0, 80).map((log) => ({
              logId: log.logId,
              date: log.date,
              performedAt: log.performedAt,
              loggedAt: log.loggedAt,
              source: log.source,
              isImported: log.isImported,
              metadata: log.metadata,
            }))}
          />
        </div>
      </DeveloperPanel>
    </div>
  )
}
