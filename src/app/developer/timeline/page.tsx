'use client'

import { useState } from 'react'

import {
  DeveloperModuleHeader,
  DeveloperPanel,
  FlowArrow,
  StatusPill,
} from '@/components/developer-workspace/DeveloperWorkspaceShell'
import { getEngineeringSummary } from '@/lib/developer-workspace'

export default function DeveloperTimelinePage() {
  const { timeline } = getEngineeringSummary()
  const [expandedId, setExpandedId] = useState<string | null>(timeline[0]?.id ?? null)

  return (
    <>
      <DeveloperModuleHeader
        title="Engineering Timeline"
        description="Architectural evolution from Engineering Summary — expand a milestone for purpose, docs, and follow-ups."
      />
      <div style={{ display: 'grid', gap: 0 }}>
        {timeline.map((event, index) => {
          const expanded = expandedId === event.id
          return (
            <div key={event.id}>
              <DeveloperPanel>
                <button
                  type="button"
                  onClick={() => setExpandedId(expanded ? null : event.id)}
                  style={{
                    all: 'unset',
                    cursor: 'pointer',
                    display: 'block',
                    width: '100%',
                  }}
                >
                  <div style={{ display: 'flex', gap: 10, alignItems: 'baseline', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        fontSize: 12,
                        color: 'var(--muted-foreground)',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <h3 style={{ margin: 0, fontSize: 16 }}>{event.title}</h3>
                    <StatusPill label={event.era} tone="accent" />
                    <span style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>
                      {expanded ? '▾' : '▸'}
                    </span>
                  </div>
                  <p
                    style={{
                      margin: '10px 0 0',
                      fontSize: 14,
                      lineHeight: 1.5,
                      color: 'var(--muted-foreground)',
                    }}
                  >
                    {event.purpose}
                  </p>
                </button>

                {expanded ? (
                  <div style={{ marginTop: 12, display: 'grid', gap: 10, fontSize: 13 }}>
                    {event.documentation.length > 0 ? (
                      <div>
                        <strong>Documentation</strong>
                        <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                          {event.documentation.map((doc) => (
                            <li key={doc}>
                              <code>{doc}</code>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    {event.architecturalDecisions?.length ? (
                      <div>
                        <strong>Architectural decisions</strong>
                        <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                          {event.architecturalDecisions.map((decision) => (
                            <li key={decision}>{decision}</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    {event.followUpInitiatives?.length ? (
                      <div>
                        <strong>Follow-up initiatives</strong>
                        <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                          {event.followUpInitiatives.map((id) => (
                            <li key={id}>
                              <code>{id}</code>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    {event.futureDependencies?.length ? (
                      <div>
                        <strong>Future dependencies</strong>
                        <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                          {event.futureDependencies.map((id) => (
                            <li key={id}>
                              <code>{id}</code>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </DeveloperPanel>
              {index < timeline.length - 1 ? <FlowArrow /> : null}
            </div>
          )
        })}
      </div>
    </>
  )
}
