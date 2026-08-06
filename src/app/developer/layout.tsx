import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'

import { DeveloperWorkspaceShell } from '@/components/developer-workspace/DeveloperWorkspaceShell'
import { isDeveloperWorkspaceEnabled } from '@/lib/developer-workspace'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Developer Workspace · HabitSync',
  robots: {
    index: false,
    follow: false,
  },
}

export default function DeveloperWorkspaceLayout({ children }: { children: ReactNode }) {
  if (!isDeveloperWorkspaceEnabled()) {
    notFound()
  }

  return <DeveloperWorkspaceShell>{children}</DeveloperWorkspaceShell>
}
