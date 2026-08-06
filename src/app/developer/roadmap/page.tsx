import {
  DeveloperModuleHeader,
  DeveloperPanel,
  ProgressBar,
  StatusPill,
} from '@/components/developer-workspace/DeveloperWorkspaceShell'
import { getEngineeringSummary } from '@/lib/developer-workspace'

const toneForStatus = {
  active: 'accent',
  completed: 'good',
  planned: 'neutral',
  blocked: 'warn',
} as const

export default function DeveloperRoadmapPage() {
  const summary = getEngineeringSummary()
  const { roadmap, initiatives, labels, planningAuthority } = summary
  const counts = roadmap.initiativeCounts

  return (
    <>
      <DeveloperModuleHeader
        title="Engineering Roadmap"
        description="What we are building, how complete it is, what is blocking us, and what comes next — from Engineering Summary."
      />

      <p style={{ margin: '0 0 16px', fontSize: 12, color: 'var(--muted-foreground)' }}>
        Planning authority: <code>{planningAuthority}</code> · Engineering state:{' '}
        <strong>Engineering Catalog → Summary</strong>
      </p>

      <div
        style={{
          display: 'grid',
          gap: 12,
          gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
          marginBottom: 16,
        }}
      >
        <DeveloperPanel title="Total">
          <div style={{ fontSize: 26, fontWeight: 700 }}>{counts.total}</div>
        </DeveloperPanel>
        <DeveloperPanel title="Active">
          <div style={{ fontSize: 26, fontWeight: 700 }}>{counts.active}</div>
        </DeveloperPanel>
        <DeveloperPanel title="Blocked">
          <div style={{ fontSize: 26, fontWeight: 700 }}>{counts.blocked}</div>
        </DeveloperPanel>
        <DeveloperPanel title="Completed">
          <div style={{ fontSize: 26, fontWeight: 700 }}>{counts.completed}</div>
        </DeveloperPanel>
      </div>

      <DeveloperPanel title="Overall progress" style={{ marginBottom: 16 }}>
        <ProgressBar value={roadmap.averageProgress} label="All initiatives" />
        <div style={{ marginTop: 12 }}>
          <ProgressBar value={roadmap.activeAverageProgress} label="Excluding planned" />
        </div>
      </DeveloperPanel>

      {roadmap.blockedInitiatives.length > 0 ? (
        <DeveloperPanel title="Blocked" style={{ marginBottom: 16 }}>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14, lineHeight: 1.55 }}>
            {roadmap.blockedInitiatives.map((item) => (
              <li key={item.id}>
                <strong>{item.title}</strong>
                {item.blockedBy.length > 0 ? (
                  <span style={{ color: 'var(--muted-foreground)' }}>
                    {' '}
                    — blocked by {item.blockedBy.join(', ')}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </DeveloperPanel>
      ) : null}

      <div style={{ display: 'grid', gap: 12 }}>
        {initiatives.map((item) => (
          <DeveloperPanel key={item.id}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 16 }}>{item.title}</h3>
                <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--muted-foreground)' }}>
                  {item.category} · Priority {item.priority} · {item.phase}
                </p>
              </div>
              <StatusPill
                label={labels.initiativeStatus(item.status)}
                tone={toneForStatus[item.status]}
              />
            </div>
            <p style={{ margin: '10px 0', fontSize: 14, lineHeight: 1.5, color: 'var(--muted-foreground)' }}>
              {item.description}
            </p>
            <ProgressBar value={item.progress} label="Progress" />
            {item.completionCriteria.length > 0 ? (
              <ul style={{ margin: '10px 0 0', paddingLeft: 18, fontSize: 12 }}>
                {item.completionCriteria.map((criterion) => (
                  <li key={criterion}>{criterion}</li>
                ))}
              </ul>
            ) : null}
            {item.documentation.length > 0 ? (
              <ul style={{ margin: '10px 0 0', paddingLeft: 18, fontSize: 12 }}>
                {item.documentation.map((doc) => (
                  <li key={doc}>
                    <code>{doc}</code>
                  </li>
                ))}
              </ul>
            ) : null}
          </DeveloperPanel>
        ))}
      </div>
    </>
  )
}
