import { describe, expect, it } from 'vitest'

import { applyScenarioSelection } from '../scenario-selection/apply-scenario-selection'
import { translateRecommendationsForIntent } from '../recommendation-translation'
import type { PracticeRecommendation } from '../practice-recommendations'

import {
  appendObservation,
  buildScenarioIntelligenceContext,
  buildScenarioIntelligenceFromTranslation,
  confidenceField,
  maxConfidence,
  resolveScenarioProfile,
  SEED_SCENARIO_PROFILES,
} from './index'

function recommendation(
  category: PracticeRecommendation['category'],
  scenarios: string[]
): PracticeRecommendation {
  return {
    category,
    priority: 1,
    recommendationScore: 50,
    recommendationType: 'recover',
    reason: 'Test',
    reasons: ['Test'],
    suggestedScenarios: scenarios,
    supportingEvidence: [],
    weaknessScore: 40,
    severity: 'medium',
  }
}

describe('resolveScenarioProfile', () => {
  it('returns seed profile for Tile Frenzy Mini', () => {
    const profile = resolveScenarioProfile('Tile Frenzy Mini')

    expect(profile.displayName).toBe('Tile Frenzy Mini')
    expect(profile.primarySkill.value).toBe('clicking')
    expect(profile.recommendedSessionTypes.warmup.value).toBe(true)
    expect(profile.overallConfidence).not.toBe('very_low')
  })

  it('returns fallback profile for unknown scenario', () => {
    const profile = resolveScenarioProfile('Custom Unknown Drill 9000')

    expect(profile.metadataSource).toBe('classification_fallback')
    expect(profile.knownNotes.value[0]).toContain('fallback')
    expect(['low', 'medium']).toContain(profile.overallConfidence)
  })

  it('exposes confidence on every seed profile field group', () => {
    const profile = resolveScenarioProfile('fuglaaXYShortstrafes')

    expect(profile.primarySkill.confidence).toBeDefined()
    expect(profile.session.typicalFatigue?.confidence).toBeDefined()
    expect(profile.recommendedSessionTypes.improve.confidence).toBeDefined()
  })
})

describe('buildScenarioIntelligenceContext', () => {
  it('resolves multiple scenario profiles', () => {
    const context = buildScenarioIntelligenceContext({
      scenarioNames: ['Tile Frenzy Mini', 'Smooth Tracking', 'Unknown Drill'],
    })

    expect(context.profilesByScenario['Tile Frenzy Mini']).toBeDefined()
    expect(context.profilesByScenario['Smooth Tracking']).toBeDefined()
    expect(context.profilesByScenario['Unknown Drill']).toBeDefined()
    expect(context.contextNotes.length).toBeGreaterThan(0)
  })

  it('builds from translation plan', () => {
    const translation = translateRecommendationsForIntent({
      intent: 'IMPROVE',
      recommendations: [recommendation('movement', ['fuglaaXYShortstrafes'])],
    })

    const context = buildScenarioIntelligenceFromTranslation(translation)

    expect(context.profilesByScenario['fuglaaXYShortstrafes']).toBeDefined()
  })
})

describe('observations', () => {
  it('appends observation and raises overall confidence ceiling', () => {
    const context = buildScenarioIntelligenceContext({
      scenarioNames: ['Tile Frenzy Mini'],
    })

    const profileBefore = context.profilesByScenario['Tile Frenzy Mini']!
    const beforeConfidence = profileBefore.overallConfidence

    const updated = appendObservation({
      context,
      observation: {
        id: 'obs-1',
        scenarioId: profileBefore.scenarioId,
        observedAt: '2026-06-21',
        source: 'personal_observation',
        evidence: 'Felt strong as session opener.',
        dimension: 'recommendedSessionTypes.warmup',
        confidenceContribution: 'very_high',
      },
    })

    expect(updated.observations).toHaveLength(1)
    expect(
      maxConfidence(
        beforeConfidence,
        updated.profilesByScenario['Tile Frenzy Mini']!.overallConfidence
      )
    ).toBe(updated.profilesByScenario['Tile Frenzy Mini']!.overallConfidence)
  })
})

describe('confidenceField', () => {
  it('creates attributed values', () => {
    const field = confidenceField({
      value: 'smooth_horizontal',
      confidence: 'high',
      source: 'community_research',
    })

    expect(field.value).toBe('smooth_horizontal')
    expect(field.source).toBe('community_research')
  })
})

describe('seed registry', () => {
  it('includes exemplar scenarios', () => {
    expect(Object.keys(SEED_SCENARIO_PROFILES).length).toBeGreaterThanOrEqual(3)
  })
})

describe('pipeline integration', () => {
  it('attaches scenario profiles to selection plan without changing selection', () => {
    const translation = translateRecommendationsForIntent({
      intent: 'IMPROVE',
      recommendations: [recommendation('clicking', ['Tile Frenzy Mini'])],
    })

    const intelligence = buildScenarioIntelligenceFromTranslation(translation)

    const withoutIntel = applyScenarioSelection({
      translationPlan: translation,
      logs: [],
    })

    const withIntel = applyScenarioSelection({
      translationPlan: translation,
      intelligenceContext: intelligence,
      logs: [],
    })

    expect(withoutIntel.diversifiedRecommendations[0]?.selection.selectedScenario).toBe(
      withIntel.diversifiedRecommendations[0]?.selection.selectedScenario
    )
    expect(withIntel.intelligence).toBeDefined()
    const selected = withIntel.diversifiedRecommendations[0]?.selection.selectedScenario
    expect(withIntel.diversifiedRecommendations[0]?.scenarioProfile?.displayName).toBe(
      selected
    )
  })
})
