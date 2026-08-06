import { describe, expect, it } from 'vitest'

import {
  CURATED_IMPORTED_SCENARIO_NAMES,
  buildScenarioClassificationIndex,
  classifyScenarioByKeywords,
  classifyScenarioByRules,
  classifyScenariosAtRuntime,
  lookupCuratedCategory,
  resolveScenarioClassification,
} from './index'
import { normalizeScenarioName } from '@/lib/import/scenario-resolver'

describe('lookupCuratedCategory', () => {
  it('returns curated categories for known imported scenarios', () => {
    expect(lookupCuratedCategory('Tile Frenzy Mini')).toBe('clicking')
    expect(lookupCuratedCategory('Smooth Tracking')).toBe('tracking')
    expect(lookupCuratedCategory('Target Switching 360 Thin')).toBe('switching')
    expect(lookupCuratedCategory('fuglaaXYShortstrafes')).toBe('movement')
    expect(lookupCuratedCategory('Movement Clicking Bounce')).toBe('mixed')
    expect(lookupCuratedCategory('KovaaKs Sandbox Intro Scenario')).toBe(
      'unknown'
    )
  })

  it('matches curated entries regardless of whitespace and casing', () => {
    expect(lookupCuratedCategory('  tile   frenzy   mini  ')).toBe('clicking')
    expect(lookupCuratedCategory('1WALL6TARGETS TE')).toBe('clicking')
  })

  it('returns null for scenarios outside the curated map', () => {
    expect(lookupCuratedCategory('Brand New Scenario')).toBeNull()
  })
})

describe('classifyScenarioByKeywords', () => {
  it('classifies tracking scenarios by keyword', () => {
    expect(classifyScenarioByKeywords('Custom Smooth Tracking Drill')).toBe(
      'tracking'
    )
  })

  it('classifies switching scenarios by keyword', () => {
    expect(classifyScenarioByKeywords('My Switching Drill')).toBe('switching')
  })

  it('classifies clicking scenarios by keyword', () => {
    expect(classifyScenarioByKeywords('Quick Flick Trainer')).toBe('clicking')
    expect(classifyScenarioByKeywords('Mega Wall Test')).toBe('clicking')
    expect(classifyScenarioByKeywords('Tile Frenzy Pro')).toBe('clicking')
  })

  it('classifies movement scenarios by strafe keyword', () => {
    expect(classifyScenarioByKeywords('XY Shortstrafes Custom')).toBe('movement')
  })

  it('returns mixed when multiple category keywords match', () => {
    expect(classifyScenarioByKeywords('Movement Clicking Bounce')).toBe('mixed')
    expect(classifyScenarioByKeywords('Tracking Switching Combo')).toBe('mixed')
  })

  it('returns unknown when no keyword matches', () => {
    expect(classifyScenarioByKeywords('Mystery Sandbox')).toBe('unknown')
  })
})

describe('classifyScenarioByRules', () => {
  it('prefers curated matches over keyword rules', () => {
    expect(classifyScenarioByRules('Air Dodge')).toBe('tracking')
    expect(classifyScenarioByRules('Thin Aiming Long')).toBe('tracking')
  })

  it('falls back to keyword rules for unseen scenarios', () => {
    expect(classifyScenarioByRules('Custom Tracking Drill')).toBe('tracking')
  })
})

describe('resolveScenarioClassification', () => {
  it('marks curated imported scenarios with curated source', () => {
    const result = resolveScenarioClassification({
      scenarioId: 'scenario-tile',
      scenarioName: 'Tile Frenzy Mini',
    })

    expect(result).toEqual({
      scenarioId: 'scenario-tile',
      scenarioName: 'Tile Frenzy Mini',
      category: 'clicking',
      source: 'curated',
    })
  })

  it('uses rule source for unseen scenarios matched by keywords', () => {
    const result = resolveScenarioClassification({
      scenarioId: 'scenario-custom',
      scenarioName: 'Custom Flick Drill',
    })

    expect(result.category).toBe('clicking')
    expect(result.source).toBe('rule')
  })

  it('falls back to unknown source when no rules match', () => {
    const result = resolveScenarioClassification({
      scenarioId: 'scenario-mystery',
      scenarioName: 'Mystery Sandbox',
    })

    expect(result.category).toBe('unknown')
    expect(result.source).toBe('unknown')
  })

  it('keeps curated unknown scenarios on curated source', () => {
    const result = resolveScenarioClassification({
      scenarioId: 'scenario-sandbox',
      scenarioName: 'KovaaKs Sandbox Intro Scenario',
    })

    expect(result.category).toBe('unknown')
    expect(result.source).toBe('curated')
  })
})

describe('classifyScenariosAtRuntime', () => {
  it('classifies every curated imported scenario deterministically', () => {
    const classifications = classifyScenariosAtRuntime(
      CURATED_IMPORTED_SCENARIO_NAMES.map((scenarioName, index) => ({
        scenarioId: `scenario-${index}`,
        scenarioName,
      }))
    )

    expect(classifications).toHaveLength(CURATED_IMPORTED_SCENARIO_NAMES.length)
    expect(classifications.every((entry) => entry.source === 'curated')).toBe(
      true
    )
    expect(
      classifications.every((entry) => entry.category !== 'unknown') ||
        classifications.some(
          (entry) =>
            entry.scenarioName === 'KovaaKs Sandbox Intro Scenario' &&
            entry.category === 'unknown'
        )
    ).toBe(true)

    const onlyUnknown = classifications.filter(
      (entry) => entry.category === 'unknown'
    )
    expect(onlyUnknown).toHaveLength(1)
    expect(onlyUnknown[0]?.scenarioName).toBe('KovaaKs Sandbox Intro Scenario')
  })

  it('builds a scenarioId lookup index', () => {
    const index = buildScenarioClassificationIndex([
      {
        scenarioId: 'scenario-a',
        scenarioName: 'Smooth Tracking',
      },
    ])

    expect(index.get('scenario-a')).toEqual({
      scenarioId: 'scenario-a',
      scenarioName: 'Smooth Tracking',
      category: 'tracking',
      source: 'curated',
    })
  })
})

describe('normalization edge cases', () => {
  it('normalizes scenario names consistently with import resolution', () => {
    const normalized = normalizeScenarioName('  1wall6targets  TE  ')

    expect(
      resolveScenarioClassification({
        scenarioId: 'scenario-wall',
        scenarioName: normalized,
      }).category
    ).toBe('clicking')
  })
})
