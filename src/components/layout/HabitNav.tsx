'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { CSSProperties } from 'react'

import { AppBrand, BackNavLink } from '@/components/layout/AppNavigation'
import { useHabitContext } from '@/contexts/HabitContext'
import {
  getHabitSectionsForArchetype,
  habitSectionPath,
  type HabitSection,
} from '@/lib/navigation/habit-routes'

const navLinkStyle = (active: boolean): CSSProperties => ({
  display: 'block',
  padding: '10px 14px',
  borderRadius: 8,
  textDecoration: 'none',
  fontSize: 14,
  fontWeight: active ? 700 : 500,
  color: active ? 'var(--foreground)' : 'var(--muted-foreground)',
  background: active ? 'var(--surface)' : 'transparent',
  border: active ? '1px solid var(--border)' : '1px solid transparent',
  minHeight: 44,
})

function getActiveSection(pathname: string, sections: Array<{ id: HabitSection }>): HabitSection | null {
  for (const section of sections) {
    if (pathname.endsWith(`/${section.id}`)) {
      return section.id
    }
  }

  return null
}

export function HabitNav() {
  const pathname = usePathname()
  const { habit, habitId } = useHabitContext()
  const sections = getHabitSectionsForArchetype(habit?.activity_archetype_id)
  const activeSection = getActiveSection(pathname, sections)

  return (
    <nav aria-label="Habit navigation">
      <div
        style={{
          fontSize: 12,
          fontWeight: 700,
          letterSpacing: '0.06em',
          textTransform: 'uppercase',
          color: 'var(--muted-foreground)',
          marginBottom: 10,
        }}
      >
        {habit?.name ?? 'Habit'}
      </div>
      <ul
        style={{
          margin: 0,
          padding: 0,
          listStyle: 'none',
          display: 'flex',
          flexDirection: 'column',
          gap: 4,
        }}
      >
        {sections.map((section) => (
          <li key={section.id}>
            <Link
              href={habitSectionPath(habitId, section.id)}
              style={navLinkStyle(activeSection === section.id)}
            >
              {section.label}
            </Link>
          </li>
        ))}
      </ul>
      <div style={{ marginTop: 16, display: 'grid', gap: 8 }}>
        <BackNavLink href="/" label="Dashboard" />
        <Link
          href="/goals"
          style={{
            fontSize: 14,
            fontWeight: 600,
            color: 'var(--accent)',
            textDecoration: 'none',
            minHeight: 44,
            display: 'inline-flex',
            alignItems: 'center',
          }}
        >
          Goals
        </Link>
      </div>
    </nav>
  )
}

export function HabitMobileNav() {
  const pathname = usePathname()
  const { habit, habitId } = useHabitContext()
  const sections = getHabitSectionsForArchetype(habit?.activity_archetype_id)
  const activeSection = getActiveSection(pathname, sections)

  return (
    <div>
      <div className="habit-shell-header__links" style={{ marginBottom: 10 }}>
        <BackNavLink href="/" label="Dashboard" />
        <Link
          href="/goals"
          className="app-back-link"
          style={{ fontSize: 14, fontWeight: 600 }}
        >
          Goals
        </Link>
      </div>
      <nav aria-label="Habit mobile navigation" className="habit-mobile-nav">
        {sections.map((section) => (
          <Link
            key={section.id}
            href={habitSectionPath(habitId, section.id)}
            className="habit-mobile-nav__link"
            style={navLinkStyle(activeSection === section.id)}
          >
            {section.label}
          </Link>
        ))}
      </nav>
    </div>
  )
}

export { AppBrand }
