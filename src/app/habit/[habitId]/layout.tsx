import { HabitShell } from '@/components/layout/HabitShell'

export default function HabitLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <HabitShell>{children}</HabitShell>
}
