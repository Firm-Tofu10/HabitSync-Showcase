import { describe, expect, it } from 'vitest'

import {
  filterDeterministicBootDevLogIds,
  getHistoricalHabitMigrationRecord,
  isDeterministicBootDevTopic,
  isHabitBuildingHistoryRecord,
} from '@/lib/alpha/historical-habit-migration'

describe('historical-habit-migration', () => {
  it('matches only deterministically tagged Boot.dev topics', () => {
    expect(isDeterministicBootDevTopic('Boot.dev')).toBe(true)
    expect(isDeterministicBootDevTopic('Boot.dev – Chapter 5: Debugging (L3)')).toBe(true)
    expect(isDeterministicBootDevTopic('Boot.dev Python')).toBe(true)
    expect(isDeterministicBootDevTopic('HabitSync Architecture')).toBe(false)
    expect(isDeterministicBootDevTopic('Python')).toBe(false)
    expect(isDeterministicBootDevTopic('ch5 l5')).toBe(false)
  })

  it('filters Boot.dev log ids from candidate rows', () => {
    const ids = filterDeterministicBootDevLogIds([
      { id: 'a', topic: 'Boot.dev' },
      { id: 'b', topic: 'HabitSync documentation' },
      { id: 'c', topic: 'Boot.dev Python' },
    ])

    expect(ids).toEqual(['a', 'c'])
  })

  it('records Boot.dev split as completed with migrated history', () => {
    const bootDev = getHistoricalHabitMigrationRecord('Boot.dev')
    expect(bootDev?.disposition).toBe('split_completed')
    expect(bootDev?.logCount).toBe(11)
    expect(bootDev?.trustNote).toBeNull()
  })

  it('records HabitSync as project-only after split', () => {
    const habitsync = getHistoricalHabitMigrationRecord('HabitSync Development')
    expect(habitsync?.disposition).toBe('split_completed')
    expect(habitsync?.logCount).toBe(18)
    expect(habitsync?.trustNote).toBeNull()
  })

  it('marks zero-log habits as building history records', () => {
    expect(isHabitBuildingHistoryRecord(getHistoricalHabitMigrationRecord('TraderForge'))).toBe(true)
    expect(isHabitBuildingHistoryRecord(getHistoricalHabitMigrationRecord('Boot.dev'))).toBe(false)
  })
})
