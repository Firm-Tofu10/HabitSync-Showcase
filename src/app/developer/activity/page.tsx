import Link from 'next/link'

import {
  DeveloperModuleHeader,
  DeveloperPanel,
  StatusPill,
} from '@/components/developer-workspace/DeveloperWorkspaceShell'
import { getEngineeringSummary, type DeveloperUtilityKind } from '@/lib/developer-workspace'

const KIND_META: Record<
  DeveloperUtilityKind,
  { label: string; tone: 'warn' | 'neutral' | 'accent' | 'bad' }
> = {
  temporary: { label: 'Temporary', tone: 'warn' },
  legacy: { label: 'Legacy', tone: 'neutral' },
  'migration-candidate': { label: 'Migration candidate', tone: 'accent' },
  experimental: { label: 'Experimental', tone: 'bad' },
}

export default function DeveloperActivityPage() {
  const { utilities, utilitiesByKind } = getEngineeringSummary()
  const kinds: DeveloperUtilityKind[] = [
    'temporary',
    'legacy',
    'migration-candidate',
    'experimental',
  ]

  return (
    <>
      <DeveloperModuleHeader
        title="Developer Activity"
        description="Engineering utilities owned by the Catalog. Temporary and legacy tools migrate here; inspectors are permanent platform capabilities."
      />

      <DeveloperPanel title="Ownership intent" style={{ marginBottom: 16 }}>
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14, lineHeight: 1.55 }}>
          <li>
            <strong>Temporary</strong> — Product Readiness only; expect relocation or deletion.
          </li>
          <li>
            <strong>Legacy</strong> — still on product surfaces in development; workspace is the destination.
          </li>
          <li>
            <strong>Migration candidate</strong> — scheduled to move into inspectors or this page.
          </li>
          <li>
            <strong>Experimental</strong> — prototypes or future permanent capabilities (see expectedPermanent).
          </li>
        </ul>
      </DeveloperPanel>

      {kinds.map((kind) => {
        const items = utilitiesByKind[kind]
        if (items.length === 0) return null
        const meta = KIND_META[kind]
        return (
          <DeveloperPanel key={kind} title={meta.label} style={{ marginBottom: 12 }}>
            <div style={{ display: 'grid', gap: 12 }}>
              {items.map((utility) => (
                <div
                  key={utility.id}
                  style={{
                    padding: 12,
                    borderRadius: 8,
                    border: '1px solid var(--border)',
                    background: 'var(--background)',
                  }}
                >
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                    <StatusPill label={meta.label} tone={meta.tone} />
                    <StatusPill
                      label={utility.expectedPermanent ? 'Expected permanent' : 'Not permanent'}
                      tone={utility.expectedPermanent ? 'good' : 'neutral'}
                    />
                  </div>
                  <h3 style={{ margin: 0, fontSize: 15 }}>{utility.title}</h3>
                  <p
                    style={{
                      margin: '8px 0',
                      fontSize: 13,
                      lineHeight: 1.5,
                      color: 'var(--muted-foreground)',
                    }}
                  >
                    {utility.summary}
                  </p>
                  <code style={{ fontSize: 12 }}>{utility.path}</code>
                </div>
              ))}
            </div>
          </DeveloperPanel>
        )
      })}

      <DeveloperPanel title="Related inspectors" style={{ marginTop: 4 }}>
        <p style={{ margin: '0 0 8px', fontSize: 13, color: 'var(--muted-foreground)' }}>
          {utilities.length} utilities in Catalog · Inspectors consume Platform Summary
        </p>
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14, lineHeight: 1.6 }}>
          <li>
            <Link href="/developer/engines">Engine Inspector</Link>
          </li>
          <li>
            <Link href="/developer/habits">Habit Inspector</Link>
          </li>
          <li>
            <Link href="/developer/logging">Logging Inspector</Link>
          </li>
        </ul>
      </DeveloperPanel>
    </>
  )
}
