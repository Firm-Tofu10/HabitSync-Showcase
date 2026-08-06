'use client'

import { ContentPanel } from '@/components/layout/ContentPanel'
import { DashboardBadge } from '@/components/layout/dashboard-layout'
import { usePersonalizationOptional } from '@/contexts/PersonalizationContext'
import {
  getArchetypePersonalizationSlice,
  getPersonalizationReadinessLabel,
} from '@/lib/personalization'
import type { ActivityArchetypeId } from '@/lib/archetypes/types'

const READINESS_COLORS: Record<string, string> = {
  ready: '#16a34a',
  partial: '#d97706',
  unavailable: '#64748b',
}

export function PersonalizationContextPanel({
  archetypeId,
}: {
  archetypeId: ActivityArchetypeId
}) {
  const personalization = usePersonalizationOptional()
  if (!personalization) {
    return null
  }

  const slice = getArchetypePersonalizationSlice(personalization.context, archetypeId)
  if (!slice) {
    return null
  }

  const label = getPersonalizationReadinessLabel(slice.readiness)
  const color = READINESS_COLORS[slice.readiness] ?? '#64748b'

  return (
    <ContentPanel title="Personalization Context" variant="compact">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        <DashboardBadge label={label} color={color} />
        <span style={{ fontSize: 13, color: 'var(--muted-foreground)' }}>
          Profile-driven defaults (coaching unchanged)
        </span>
      </div>
      <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.5 }}>
        {slice.hints.map((hint) => (
          <li key={hint}>{hint}</li>
        ))}
      </ul>
      {slice.hydrationTarget && (
        <p style={{ margin: '12px 0 0', fontSize: 13 }}>
          Suggested daily target:{' '}
          <strong>{slice.hydrationTarget.recommendedDailyOz} oz</strong>
          {slice.hydrationTarget.profileApplied ? '' : ' (defaults)'}
        </p>
      )}
    </ContentPanel>
  )
}
