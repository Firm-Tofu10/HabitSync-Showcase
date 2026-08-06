import {
  DeveloperModuleHeader,
  DeveloperPanel,
  ProgressBar,
  StatusPill,
} from '@/components/developer-workspace/DeveloperWorkspaceShell'
import { getEngineeringSummary, type ProductReadinessTaskStatus } from '@/lib/developer-workspace'

const SECTION_META: Record<
  ProductReadinessTaskStatus,
  { title: string; tone: 'good' | 'accent' | 'warn' | 'bad' }
> = {
  done: { title: 'Completed', tone: 'good' },
  in_progress: { title: 'In Progress', tone: 'accent' },
  outstanding: { title: 'Outstanding', tone: 'warn' },
  blocked: { title: 'Blocked', tone: 'bad' },
}

export default function DeveloperProductReadinessPage() {
  const summary = getEngineeringSummary()
  const { readinessByStatus, readinessCounts, readinessStatusOrder, labels } = summary

  return (
    <>
      <DeveloperModuleHeader
        title="Product Readiness"
        description="Validation work grouped by Engineering Summary status — Completed / In Progress / Outstanding / Blocked."
      />

      <DeveloperPanel style={{ marginBottom: 16 }}>
        <ProgressBar value={readinessCounts.completionRate} label="Readiness completion" />
        <p style={{ margin: '10px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>
          {readinessCounts.done} completed · {readinessCounts.in_progress} in progress ·{' '}
          {readinessCounts.outstanding} outstanding · {readinessCounts.blocked} blocked
        </p>
      </DeveloperPanel>

      <div style={{ display: 'grid', gap: 16 }}>
        {readinessStatusOrder.map((status) => {
          const tasks = readinessByStatus[status]
          const meta = SECTION_META[status]
          return (
            <DeveloperPanel key={status} title={meta.title}>
              {tasks.length === 0 ? (
                <p style={{ margin: 0, fontSize: 13, color: 'var(--muted-foreground)' }}>None.</p>
              ) : (
                <div style={{ display: 'grid', gap: 12 }}>
                  {tasks.map((task) => (
                    <div
                      key={task.id}
                      style={{
                        padding: 12,
                        borderRadius: 8,
                        border: '1px solid var(--border)',
                        background: 'var(--background)',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          gap: 12,
                          flexWrap: 'wrap',
                        }}
                      >
                        <h3 style={{ margin: 0, fontSize: 15 }}>{task.title}</h3>
                        <StatusPill label={labels.readinessStatus(status)} tone={meta.tone} />
                      </div>
                      <p
                        style={{
                          margin: '8px 0 0',
                          fontSize: 13,
                          lineHeight: 1.5,
                          color: 'var(--muted-foreground)',
                        }}
                      >
                        {task.summary}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </DeveloperPanel>
          )
        })}
      </div>
    </>
  )
}
