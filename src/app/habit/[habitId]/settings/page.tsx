'use client'

import { ContentPanel } from '@/components/layout/ContentPanel'
import { PageHeader } from '@/components/layout/HabitShell'
import { HabitSettingsPanel } from '@/components/settings/HabitSettingsPanel'

export default function HabitSettingsPage() {
  return (
    <>
      <PageHeader
        title="Settings"
        description="Manage metrics, manual logs, and habit configuration."
      />

      <ContentPanel
        title="Habit Settings"
        description="Classification overrides and advanced settings will be added in a future phase."
      >
        <HabitSettingsPanel />
      </ContentPanel>
    </>
  )
}
