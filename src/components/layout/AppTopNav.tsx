'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { isDeveloperWorkspaceNavVisible } from '@/lib/developer-workspace'

export function AppTopNav() {
  const pathname = usePathname()
  const showDeveloper = isDeveloperWorkspaceNavVisible()

  const navItem = (href: string, label: string) => {
    const active = pathname === href || (href !== '/' && pathname.startsWith(href))
    return (
      <Link
        href={href}
        className={
          active ? 'app-top-nav__link app-top-nav__link--active' : 'app-top-nav__link app-top-nav__link--inactive'
        }
      >
        {label}
      </Link>
    )
  }

  return (
    <nav aria-label="Primary" className="app-top-nav">
      {navItem('/', 'Dashboard')}
      {navItem('/goals', 'Goals')}
      {showDeveloper ? navItem('/developer', 'Developer') : null}
    </nav>
  )
}
