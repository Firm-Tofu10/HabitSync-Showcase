import { formatScenarioCategoryLabel } from '@/lib/analytics/classification/format'
import type { ScenarioCategory } from '@/lib/analytics/classification/types'
import type { CoachingInsight } from '@/lib/analytics/coaching-insights'
import type { PracticeRecommendation } from '@/lib/analytics/practice-recommendations'
import type { WeaknessFinding } from '@/lib/analytics/weakness-findings'

import type { AdaptiveWarmupPlan } from './adaptive-warmup'
import type { ReadinessProfile } from './types'
import type { TrainingIntent } from './types'

export type IntentPlanAction = {
  actionId: string
  label: string
  description: string
  priority: number
}

export type IntentPlanVolume = 'minimal' | 'moderate' | 'expanded'

export type IntentPlan = {
  intent: TrainingIntent
  headline: string
  recommendedAction: string
  actions: IntentPlanAction[]
  estimatedVolume: IntentPlanVolume
  focusCategories: ScenarioCategory[]
  warnings: string[]
}

export type IntentPlanningInput = {
  intent: TrainingIntent
  readiness: ReadinessProfile
  recommendations: PracticeRecommendation[]
  weaknesses: WeaknessFinding[]
  insights: CoachingInsight[]
  adaptiveWarmup?: AdaptiveWarmupPlan
}

function label(category: ScenarioCategory): string {
  return formatScenarioCategoryLabel(category)
}

function topRecommendations(
  recommendations: PracticeRecommendation[],
  limit: number
): PracticeRecommendation[] {
  return [...recommendations]
    .sort((a, b) => a.priority - b.priority)
    .slice(0, limit)
}

function neglectedCategories(weaknesses: WeaknessFinding[]): ScenarioCategory[] {
  return weaknesses
    .filter((weakness) => weakness.types.includes('neglected'))
    .map((weakness) => weakness.category)
}

function buildWarmupPlan(input: IntentPlanningInput): IntentPlan {
  const warmup = input.adaptiveWarmup
  const actions: IntentPlanAction[] = []

  if (warmup) {
    for (const rec of warmup.recommendations.filter(
      (item) => item.additionalRunsRecommended > 0
    )) {
      actions.push({
        actionId: `warmup:${rec.category}`,
        label: `Warm up ${label(rec.category)}`,
        description: rec.message,
        priority: actions.length + 1,
      })
    }
    if (warmup.sequence.length > 0) {
      actions.push({
        actionId: 'warmup:sequence',
        label: 'Suggested warm-up sequence',
        description: warmup.sequence.join(' → '),
        priority: actions.length + 1,
      })
    }
  }

  if (actions.length === 0) {
    actions.push({
      actionId: 'warmup:general',
      label: 'Light activation',
      description: 'Run 1–2 familiar scenarios per core category before playing.',
      priority: 1,
    })
  }

  const recommendedAction = warmup?.readyForGameplay
    ? 'You appear ready for gameplay after a short activation block.'
    : warmup?.summary ?? 'Complete readiness drills before competitive play.'

  return {
    intent: 'WARMUP',
    headline: 'Prepare for immediate gameplay',
    recommendedAction,
    actions,
    estimatedVolume: 'minimal',
    focusCategories: warmup?.recommendations.map((item) => item.category) ?? [],
    warnings:
      input.readiness.state === 'FATIGUED'
        ? ['Fatigue detected — consider a lighter warm-up or rest first.']
        : [],
  }
}

function buildImprovePlan(input: IntentPlanningInput): IntentPlan {
  const recs = topRecommendations(input.recommendations, 3)
  const actions = recs.map((rec, index) => ({
    actionId: `improve:${rec.category}`,
    label: `Train ${label(rec.category)}`,
    description:
      rec.suggestedScenarios.length > 0
        ? rec.suggestedScenarios.slice(0, 2).join(', ')
        : rec.reason,
    priority: index + 1,
  }))

  const warnings: string[] = []
  if (input.readiness.state === 'FATIGUED') {
    warnings.push('Fatigue may limit quality reps — reduce volume or recover first.')
  }

  return {
    intent: 'IMPROVE',
    headline: 'Build long-term skill improvement',
    recommendedAction:
      recs[0] !== undefined
        ? `Focus on ${label(recs[0].category)}: ${recs[0].suggestedScenarios[0] ?? recs[0].reason}`
        : 'Import more sessions to refine improvement priorities.',
    actions,
    estimatedVolume: 'moderate',
    focusCategories: recs.map((rec) => rec.category),
    warnings,
  }
}

function buildMaintainPlan(input: IntentPlanningInput): IntentPlan {
  const neglected = neglectedCategories(input.weaknesses)
  const recs = topRecommendations(input.recommendations, 2)
  const actions: IntentPlanAction[] = []

  for (const category of neglected.slice(0, 2)) {
    const rec = recs.find((item) => item.category === category)
    actions.push({
      actionId: `maintain:neglect:${category}`,
      label: `Prevent ${label(category)} decay`,
      description: rec?.suggestedScenarios[0] ?? 'One short block to retain sharpness.',
      priority: actions.length + 1,
    })
  }

  if (actions.length === 0 && recs[0]) {
    actions.push({
      actionId: `maintain:${recs[0].category}`,
      label: `Minimum ${label(recs[0].category)} touch`,
      description: 'One focused block to preserve recent form.',
      priority: 1,
    })
  }

  if (actions.length === 0) {
    actions.push({
      actionId: 'maintain:general',
      label: 'Short retention session',
      description: '15–20 minutes across your strongest category.',
      priority: 1,
    })
  }

  return {
    intent: 'MAINTAIN',
    headline: 'Preserve skill with minimum effective practice',
    recommendedAction:
      actions[0]?.description ?? 'Keep it short — one block per priority category.',
    actions,
    estimatedVolume: 'minimal',
    focusCategories: neglected.length > 0 ? neglected : recs.map((r) => r.category),
    warnings: [],
  }
}

function buildIntensivePlan(input: IntentPlanningInput): IntentPlan {
  const recs = topRecommendations(input.recommendations, 4)
  const actions = recs.map((rec, index) => ({
    actionId: `intensive:${rec.category}`,
    label: `High-volume ${label(rec.category)}`,
    description: `${rec.suggestedScenarios.slice(0, 3).join(', ') || rec.reason} — aim for extended block.`,
    priority: index + 1,
  }))

  const warnings: string[] = []
  if (input.readiness.state === 'FATIGUED' || input.readiness.state === 'COLD') {
    warnings.push(
      `Readiness is ${input.readiness.state.toLowerCase().replace('_', ' ')} — build volume gradually.`
    )
  }
  if (input.readiness.score < 50) {
    warnings.push('Low readiness score — monitor fatigue and stop if quality drops.')
  }

  return {
    intent: 'INTENSIVE',
    headline: 'Maximize improvement with expanded practice',
    recommendedAction:
      recs.length > 0
        ? `Stack weakness work: start with ${label(recs[0]!.category)}, then rotate categories.`
        : 'Add sessions to unlock intensive planning.',
    actions,
    estimatedVolume: 'expanded',
    focusCategories: recs.map((rec) => rec.category),
    warnings,
  }
}

/**
 * @deprecated Not for product surfaces — it is a parallel planner. Overview
 * presents the intent plan from the canonical `CoachingResult` via
 * `presentIntentPlanFromCoaching`. Retained for tests and non-Aim callers.
 */
export function buildIntentPlan(input: IntentPlanningInput): IntentPlan {
  switch (input.intent) {
    case 'WARMUP':
      return buildWarmupPlan(input)
    case 'MAINTAIN':
      return buildMaintainPlan(input)
    case 'INTENSIVE':
      return buildIntensivePlan(input)
    case 'IMPROVE':
    default:
      return buildImprovePlan(input)
  }
}
