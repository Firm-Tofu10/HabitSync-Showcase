'use client'

import { KovaaksImportPanel } from '@/components/import/KovaaksImportPanel'
import { ContentPanel } from '@/components/layout/ContentPanel'
import { PageHeader } from '@/components/layout/HabitShell'
import { useHabitSectionRedirect } from '@/hooks/useHabitSectionRedirect'

export default function HabitImportPage() {
  const redirecting = useHabitSectionRedirect('import')

  if (redirecting) {
    return null
  }

  return (
    <>
      <PageHeader
        title="Import"
        description="Upload Kovaaks stats CSV exports into this habit."
      />

      <ContentPanel title="📤 Kovaaks CSV Import">
        <KovaaksImportPanel />
      </ContentPanel>
    </>
  )
}
