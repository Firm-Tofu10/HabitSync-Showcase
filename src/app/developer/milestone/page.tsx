import {
  DeveloperModuleHeader,
  DeveloperPanel,
  FlowArrow,
  StatusPill,
} from '@/components/developer-workspace/DeveloperWorkspaceShell'
import { getEngineeringSummary } from '@/lib/developer-workspace'

function ProgressionSection({
  title,
  tone,
  items,
}: {
  title: string
  tone: 'good' | 'accent' | 'warn'
  items: readonly string[]
}) {
  return (
    <DeveloperPanel>
      <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
        <StatusPill label={title} tone={tone} />
      </div>
      <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14, lineHeight: 1.55 }}>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </DeveloperPanel>
  )
}

export default function DeveloperMilestonePage() {
  const { milestone } = getEngineeringSummary()

  return (
    <>
      <DeveloperModuleHeader
        title="Current Milestone"
        description="Engineering momentum — and what prevents the next milestone."
      />
      <DeveloperPanel style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          <StatusPill label={milestone.name} tone="accent" />
          <StatusPill label={milestone.phase} tone="neutral" />
        </div>
        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55 }}>{milestone.summary}</p>
      </DeveloperPanel>

      <ProgressionSection title="Completed" tone="good" items={milestone.completed} />
      <FlowArrow />
      <ProgressionSection title="Current" tone="accent" items={milestone.current} />
      <FlowArrow />
      <ProgressionSection title="Next" tone="warn" items={milestone.next} />

      <DeveloperPanel title="Exit criteria — what prevents the next milestone?" style={{ marginTop: 16 }}>
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14, lineHeight: 1.55 }}>
          {milestone.exitCriteria.map((criterion) => (
            <li key={criterion}>{criterion}</li>
          ))}
        </ul>
      </DeveloperPanel>
    </>
  )
}
