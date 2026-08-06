'use client'

import type { CapacityEvent } from '@/lib/capacity'
import { presentCapacityBannerCopy } from '@/lib/capacity'
import { DashboardSection } from '@/components/dashboard/DashboardSection'
import { dashboardSectionSubtitleStyle } from '@/lib/presentation/dashboard-ui'

export function CapacityEventBanner({ event }: { event: CapacityEvent }) {
  const copy = presentCapacityBannerCopy(event)

  return (
    <DashboardSection variant="accent" aria-label={copy.title} style={{ marginTop: 16 }}>
      <div
        style={{
          fontSize: 11,
          fontWeight: 700,
          letterSpacing: '0.04em',
          textTransform: 'uppercase',
          color: 'var(--accent)',
        }}
      >
        {copy.title}
      </div>
      <div style={{ marginTop: 2, fontSize: 15, fontWeight: 700 }}>{copy.dateRange}</div>
      <p style={{ ...dashboardSectionSubtitleStyle, marginTop: 6 }}>{copy.message}</p>
    </DashboardSection>
  )
}
