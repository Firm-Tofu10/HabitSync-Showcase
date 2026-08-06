import { existsSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  HABIT_SECTIONS,
  getHabitSectionsForArchetype,
  habitOverviewPath,
  habitRootPath,
  habitSectionPath,
  isHabitSection,
} from './habit-routes'

const HABIT_ROUTE_ROOT = join(process.cwd(), 'src/app/habit/[habitId]')

describe('habitSectionPath', () => {
  it('builds paths for each habit section', () => {
    const habitId = 'habit-123'

    expect(habitSectionPath(habitId, 'overview')).toBe('/habit/habit-123/overview')
    expect(habitSectionPath(habitId, 'analytics')).toBe('/habit/habit-123/analytics')
    expect(habitSectionPath(habitId, 'history')).toBe('/habit/habit-123/history')
    expect(habitSectionPath(habitId, 'import')).toBe('/habit/habit-123/import')
    expect(habitSectionPath(habitId, 'settings')).toBe('/habit/habit-123/settings')
  })

  it('defaults to overview', () => {
    expect(habitSectionPath('habit-abc')).toBe('/habit/habit-abc/overview')
  })

  it('builds the habit root path', () => {
    expect(habitRootPath('habit-abc')).toBe('/habit/habit-abc')
  })

  it('encodes habit ids for URL safety', () => {
    const habitId = 'c742765d-b5f6-4c67-b146-f02d2a64b753'
    expect(habitSectionPath(habitId, 'overview')).toBe(`/habit/${habitId}/overview`)
  })
})

describe('habit app router coverage', () => {
  it('matches every navigable section to an App Router page', () => {
    expect(existsSync(join(HABIT_ROUTE_ROOT, 'page.tsx'))).toBe(true)

    for (const section of HABIT_SECTIONS) {
      expect(existsSync(join(HABIT_ROUTE_ROOT, section.id, 'page.tsx'))).toBe(true)
    }
  })
})

describe('habitOverviewPath', () => {
  it('returns overview href for known habits only', () => {
    const known = new Set(['habit-abc'])
    expect(habitOverviewPath('habit-abc', known)).toBe('/habit/habit-abc/overview')
    expect(habitOverviewPath('habit-missing', known)).toBeNull()
    expect(habitOverviewPath('', known)).toBeNull()
  })
})

describe('isHabitSection', () => {
  it('validates known section ids', () => {
    for (const section of HABIT_SECTIONS) {
      expect(isHabitSection(section.id)).toBe(true)
    }

    expect(isHabitSection('coaching')).toBe(false)
  })
})

describe('getHabitSectionsForArchetype', () => {
  it('returns all sections for aim training', () => {
    expect(getHabitSectionsForArchetype('aim_training').map((section) => section.id)).toEqual([
      'overview',
      'analytics',
      'history',
      'import',
      'settings',
    ])
  })

  it('hides analytics and import for water intake', () => {
    expect(getHabitSectionsForArchetype('water_intake').map((section) => section.id)).toEqual([
      'overview',
      'history',
      'settings',
    ])
  })

  it('hides import and analytics for learning (insights live on Overview)', () => {
    expect(getHabitSectionsForArchetype('learning').map((section) => section.id)).toEqual([
      'overview',
      'history',
      'settings',
    ])
  })
})
