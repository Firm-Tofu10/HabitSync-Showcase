import type { SupabaseClient } from '@supabase/supabase-js'

import {
  buildHabitInsertPayload,
  buildMetricSeedRows,
  seedMissingMetricsForHabit,
} from '@/lib/archetypes/habit-creation'
import { buildArchetypeConfiguration } from '@/lib/archetypes/configuration'
import {
  mergeHabitActivityTypeConfigIntoArchetypeConfig,
  readHabitActivityTypeConfigFromArchetypeConfig,
} from '@/lib/archetypes/activity-types'
import { resolveDefaultRecommendedActivityTypeForName } from '@/lib/archetypes/activity-type-defaults'
import {
  mergeHabitLearningProgressConfigIntoArchetypeConfig,
  readHabitLearningProgressConfigFromArchetypeConfig,
} from '@/lib/archetypes/learning-progress'
import { resolveDefaultRecommendedLearningProgressUnitForName } from '@/lib/archetypes/learning-progress-defaults'
import type { Database } from '@/lib/database.types'
import {
  hasHabitExpectationInConfig,
  mergeHabitExpectationIntoConfig,
  readHabitExpectationFromConfig,
  type HabitExpectation,
} from '@/lib/habits/habit-expectation'
import { resolveDefaultHabitExpectationForName } from '@/lib/habits/habit-expectation-defaults'
import { resolveAlphaPortfolioRelationshipSpecs, removeObsoleteProjectEquivalentRelationships } from '@/lib/habits/habit-relationship-defaults'
import { createSupabaseHabitRelationshipRepository } from '@/lib/habits/supabase-habit-relationship-repository'
import { createSupabaseGoalRepository } from '@/lib/goals/supabase-goal-repository'
import {
  mergeGoalCompletionGroupsIntoConfig,
  type GoalCompletionGroupConfig,
} from '@/lib/goals/goal-completion-groups'
import type { Goal } from '@/lib/goals/types'

import {
  ALPHA_PORTFOLIO_GOALS,
  buildAlphaPortfolioArchetypeConfig,
  findAlphaPortfolioHabitSpecByName,
  normalizeAlphaPortfolioName,
  resolveAlphaPortfolioArchetypeId,
  type AlphaPortfolioArchetypeKind,
  type AlphaPortfolioCompletionGroupSpec,
  type AlphaPortfolioGoalSpec,
  type AlphaPortfolioHabitSpec,
} from './alpha-portfolio-config'

type HabitRow = Database['public']['Tables']['habits']['Row']

export type AlphaPortfolioSetupResult = {
  goalsCreated: number
  habitsCreated: number
  habitsRenamed: number
  habitsUpdated: number
  associationsCreated: number
  relationshipsCreated: number
  relationshipsRemoved: number
  habitsRetired: number
  completionGroupsUpdated: number
  goalIds: Record<string, string>
  habitIds: Record<string, string>
}

function slugifyGoalCompletionGroupId(name: string, index: number): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

  return slug || `completion-group-${index}`
}

function buildCompletionGroupConfigsFromSpec(
  groups: readonly AlphaPortfolioCompletionGroupSpec[],
  habitIds: Record<string, string>
): GoalCompletionGroupConfig[] {
  return groups.map((group, index) => ({
    id: slugifyGoalCompletionGroupId(group.name, index),
    name: group.name,
    rule: group.rule,
    memberHabitIds: group.memberHabitNames
      .map((habitName) => habitIds[habitName])
      .filter((habitId): habitId is string => Boolean(habitId)),
  }))
}

function completionGroupConfigsMatch(
  existing: GoalCompletionGroupConfig[] | undefined,
  next: GoalCompletionGroupConfig[]
): boolean {
  if (!existing || existing.length !== next.length) {
    return false
  }

  return existing.every((group, index) => {
    const candidate = next[index]
    if (!candidate) {
      return false
    }

    return (
      group.id === candidate.id &&
      group.name === candidate.name &&
      group.rule === candidate.rule &&
      group.memberHabitIds.join('|') === candidate.memberHabitIds.join('|')
    )
  })
}

async function ensureGoalCompletionGroups(
  repository: ReturnType<typeof createSupabaseGoalRepository>,
  goal: Goal,
  goalSpec: AlphaPortfolioGoalSpec,
  habitIds: Record<string, string>
): Promise<boolean> {
  if (!goalSpec.completionGroups?.length) {
    return false
  }

  const nextGroups = buildCompletionGroupConfigsFromSpec(goalSpec.completionGroups, habitIds)
  if (nextGroups.length === 0) {
    return false
  }

  const existingGroups = goal.config?.completionGroups
  if (completionGroupConfigsMatch(existingGroups, nextGroups)) {
    return false
  }

  await repository.update(goal.id, goal.userId, {
    config: mergeGoalCompletionGroupsIntoConfig(goal.config, nextGroups),
  })
  return true
}

function mergeArchetypeConfig(
  kind: AlphaPortfolioArchetypeKind,
  spec: AlphaPortfolioHabitSpec
): Database['public']['Tables']['habits']['Insert']['archetype_config'] {
  const archetypeId = resolveAlphaPortfolioArchetypeId(kind)
  const configuration = buildArchetypeConfiguration(archetypeId)
  const portfolioMetadata = buildAlphaPortfolioArchetypeConfig(kind, spec.cadence)
  const defaultExpectation = resolveDefaultHabitExpectationForName(spec.name)

  let merged: Record<string, unknown> = {
    ...configuration,
    ...portfolioMetadata,
  }

  if (defaultExpectation) {
    merged = mergeHabitExpectationIntoConfig(merged, defaultExpectation)
  }

  const defaultActivityTypeId = resolveDefaultRecommendedActivityTypeForName(spec.name)
  if (defaultActivityTypeId) {
    merged = mergeHabitActivityTypeConfigIntoArchetypeConfig(merged, {
      recommendedTypeId: defaultActivityTypeId,
    })
  }

  const defaultProgressUnit = resolveDefaultRecommendedLearningProgressUnitForName(spec.name)
  if (defaultProgressUnit) {
    merged = mergeHabitLearningProgressConfigIntoArchetypeConfig(merged, {
      recommendedUnit: defaultProgressUnit,
    })
  }

  return merged as Database['public']['Tables']['habits']['Insert']['archetype_config']
}

function applyMissingHabitActivityType(
  habit: HabitRow,
  spec: AlphaPortfolioHabitSpec
): Record<string, unknown> | null {
  if (readHabitActivityTypeConfigFromArchetypeConfig(habit.archetype_config)) {
    return null
  }

  const defaultActivityTypeId =
    resolveDefaultRecommendedActivityTypeForName(spec.name) ??
    resolveDefaultRecommendedActivityTypeForName(habit.name)

  if (!defaultActivityTypeId) {
    return null
  }

  return mergeHabitActivityTypeConfigIntoArchetypeConfig(habit.archetype_config, {
    recommendedTypeId: defaultActivityTypeId,
  })
}

function applyMissingHabitLearningProgress(
  habit: HabitRow,
  spec: AlphaPortfolioHabitSpec
): Record<string, unknown> | null {
  if (readHabitLearningProgressConfigFromArchetypeConfig(habit.archetype_config)) {
    return null
  }

  const defaultProgressUnit =
    resolveDefaultRecommendedLearningProgressUnitForName(spec.name) ??
    resolveDefaultRecommendedLearningProgressUnitForName(habit.name)

  if (!defaultProgressUnit) {
    return null
  }

  return mergeHabitLearningProgressConfigIntoArchetypeConfig(habit.archetype_config, {
    recommendedUnit: defaultProgressUnit,
  })
}

function applyMissingHabitExpectation(
  habit: HabitRow,
  spec: AlphaPortfolioHabitSpec
): Record<string, unknown> | null {
  if (hasHabitExpectationInConfig(habit.archetype_config)) {
    return null
  }

  const defaultExpectation =
    resolveDefaultHabitExpectationForName(spec.name) ??
    resolveDefaultHabitExpectationForName(habit.name)

  if (!defaultExpectation) {
    return null
  }

  return mergeHabitExpectationIntoConfig(habit.archetype_config, defaultExpectation)
}

const LEGACY_BOOT_DEV_EXPECTATION: HabitExpectation = {
  frequency: 'daily',
  targetCount: 1,
  deliberatePractice: true,
  priority: 'high',
}

const BOOT_DEV_WEEKLY_MINUTES_EXPECTATION: HabitExpectation = {
  frequency: 'weekly',
  targetCount: 120,
  deliberatePractice: true,
  priority: 'high',
}

function expectationsMatch(left: HabitExpectation, right: HabitExpectation): boolean {
  return (
    left.frequency === right.frequency &&
    left.targetCount === right.targetCount &&
    left.deliberatePractice === right.deliberatePractice &&
    left.priority === right.priority
  )
}

function applyBootDevExpectationUpgrade(habit: HabitRow): Record<string, unknown> | null {
  if (normalizeAlphaPortfolioName(habit.name) !== normalizeAlphaPortfolioName('Boot.dev')) {
    return null
  }

  const existing = readHabitExpectationFromConfig(habit.archetype_config)
  if (!existing || !expectationsMatch(existing, LEGACY_BOOT_DEV_EXPECTATION)) {
    return null
  }

  return mergeHabitExpectationIntoConfig(habit.archetype_config, BOOT_DEV_WEEKLY_MINUTES_EXPECTATION)
}

async function listUserHabits(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<HabitRow[]> {
  const { data, error } = await supabase
    .from('habits')
    .select('*')
    .eq('user_id', userId)
    .order('name')

  if (error) {
    throw new Error(`Failed to load habits: ${error.message}`)
  }

  return data ?? []
}

function indexHabitsByNormalizedName(habits: HabitRow[]): Map<string, HabitRow> {
  const index = new Map<string, HabitRow>()

  for (const habit of habits) {
    index.set(normalizeAlphaPortfolioName(habit.name), habit)
    const spec = findAlphaPortfolioHabitSpecByName(habit.name)
    if (spec) {
      index.set(normalizeAlphaPortfolioName(spec.name), habit)
    }
  }

  return index
}

async function ensureHabit(
  supabase: SupabaseClient<Database>,
  userId: string,
  spec: AlphaPortfolioHabitSpec,
  habitIndex: Map<string, HabitRow>
): Promise<{ habit: HabitRow; created: boolean; renamed: boolean; updated: boolean }> {
  const lookupNames = [spec.name, ...(spec.legacyNames ?? [])]
  let existing: HabitRow | undefined

  for (const name of lookupNames) {
    const match = habitIndex.get(normalizeAlphaPortfolioName(name))
    if (match) {
      existing = match
      break
    }
  }

  const archetypeId = resolveAlphaPortfolioArchetypeId(spec.archetype)
  const renamed = Boolean(existing && existing.name !== spec.name)
  const needsArchetypeUpdate =
    !existing ||
    existing.activity_archetype_id !== archetypeId ||
    existing.name !== spec.name

  if (existing) {
    let nextConfig: Database['public']['Tables']['habits']['Row']['archetype_config'] =
      existing.archetype_config
    let configUpdated = false

    if (needsArchetypeUpdate) {
      nextConfig = mergeArchetypeConfig(spec.archetype, spec) as Database['public']['Tables']['habits']['Row']['archetype_config']
      const userExpectation = readHabitExpectationFromConfig(existing.archetype_config)
      if (userExpectation) {
        nextConfig = mergeHabitExpectationIntoConfig(
          nextConfig,
          userExpectation
        ) as Database['public']['Tables']['habits']['Row']['archetype_config']
      }
      const userActivityType = readHabitActivityTypeConfigFromArchetypeConfig(existing.archetype_config)
      if (userActivityType) {
        nextConfig = mergeHabitActivityTypeConfigIntoArchetypeConfig(
          nextConfig,
          userActivityType
        ) as Database['public']['Tables']['habits']['Row']['archetype_config']
      }
      const userLearningProgress = readHabitLearningProgressConfigFromArchetypeConfig(
        existing.archetype_config
      )
      if (userLearningProgress) {
        nextConfig = mergeHabitLearningProgressConfigIntoArchetypeConfig(
          nextConfig,
          userLearningProgress
        ) as Database['public']['Tables']['habits']['Row']['archetype_config']
      }
      configUpdated = true
    } else {
      let backfilledConfig: Record<string, unknown> | null = null
      const expectationBackfill = applyMissingHabitExpectation(existing, spec)
      if (expectationBackfill) {
        backfilledConfig = expectationBackfill
        configUpdated = true
      }

      const activityTypeBackfill = applyMissingHabitActivityType(
        {
          ...existing,
          archetype_config: (backfilledConfig ??
            existing.archetype_config) as Database['public']['Tables']['habits']['Row']['archetype_config'],
        },
        spec
      )
      if (activityTypeBackfill) {
        backfilledConfig = activityTypeBackfill
        configUpdated = true
      }

      const learningProgressBackfill = applyMissingHabitLearningProgress(
        {
          ...existing,
          archetype_config: (backfilledConfig ??
            existing.archetype_config) as Database['public']['Tables']['habits']['Row']['archetype_config'],
        },
        spec
      )
      if (learningProgressBackfill) {
        backfilledConfig = learningProgressBackfill
        configUpdated = true
      }

      const bootDevExpectationUpgrade = applyBootDevExpectationUpgrade({
        ...existing,
        archetype_config: (backfilledConfig ??
          existing.archetype_config) as Database['public']['Tables']['habits']['Row']['archetype_config'],
      })
      if (bootDevExpectationUpgrade) {
        backfilledConfig = bootDevExpectationUpgrade
        configUpdated = true
      }

      if (backfilledConfig) {
        nextConfig = backfilledConfig as Database['public']['Tables']['habits']['Row']['archetype_config']
      }
    }

    if (needsArchetypeUpdate || configUpdated) {
      const { data, error } = await supabase
        .from('habits')
        .update({
          name: spec.name,
          activity_archetype_id: archetypeId,
          archetype_config: nextConfig,
        })
        .eq('id', existing.id)
        .eq('user_id', userId)
        .select('*')
        .single()

      if (error || !data) {
        throw new Error(`Failed to update habit "${spec.name}": ${error?.message ?? 'no row'}`)
      }

      await seedMissingMetricsForHabit(supabase, existing.id, archetypeId)

      habitIndex.set(normalizeAlphaPortfolioName(spec.name), data)
      return { habit: data, created: false, renamed, updated: true }
    }

    return { habit: existing, created: false, renamed: false, updated: false }
  }

  const { habit: insertRow, configuration } = buildHabitInsertPayload({
    name: spec.name,
    userId,
    archetypeId,
    configOverrides: undefined,
  })

  const { data: createdHabit, error } = await supabase
    .from('habits')
    .insert([
      {
        ...insertRow,
        archetype_config: mergeArchetypeConfig(spec.archetype, spec),
      },
    ])
    .select('*')
    .single()

  if (error || !createdHabit) {
    throw new Error(`Failed to create habit "${spec.name}": ${error?.message ?? 'no row'}`)
  }

  const metricRows = buildMetricSeedRows(createdHabit.id, configuration)
  if (metricRows.length > 0) {
    const { data: existingMetrics } = await supabase
      .from('metrics')
      .select('name')
      .eq('habit_id', createdHabit.id)

    const existingNames = new Set((existingMetrics ?? []).map((metric) => metric.name))
    const missingMetrics = metricRows.filter((metric) => !existingNames.has(metric.name))

    if (missingMetrics.length > 0) {
      const { error: metricError } = await supabase.from('metrics').insert(missingMetrics)
      if (metricError) {
        throw new Error(`Failed to seed metrics for "${spec.name}": ${metricError.message}`)
      }
    }
  }

  habitIndex.set(normalizeAlphaPortfolioName(spec.name), createdHabit)
  return { habit: createdHabit, created: true, renamed: false, updated: false }
}

/**
 * Idempotent Alpha Sprint A portfolio setup — goals, habits, and one-goal-per-habit links.
 * Presentation and organizational layer only; does not write logs.
 */
export async function setupAlphaPortfolio(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<AlphaPortfolioSetupResult> {
  const repository = createSupabaseGoalRepository(supabase)
  const existingGoals = await repository.list(userId, { includeArchived: true })
  const goalIds: Record<string, string> = {}
  let goalsCreated = 0

  for (const goalSpec of ALPHA_PORTFOLIO_GOALS) {
    const existing = existingGoals.find(
      (goal) => normalizeAlphaPortfolioName(goal.title) === normalizeAlphaPortfolioName(goalSpec.title)
    )

    if (existing) {
      goalIds[goalSpec.title] = existing.id
      if (
        existing.description !== goalSpec.description ||
        existing.displayOrder !== goalSpec.displayOrder
      ) {
        await repository.update(existing.id, userId, {
          description: goalSpec.description,
          displayOrder: goalSpec.displayOrder,
        })
      }
      continue
    }

    const created = await repository.create({
      userId,
      title: goalSpec.title,
      description: goalSpec.description,
      displayOrder: goalSpec.displayOrder,
    })
    goalIds[goalSpec.title] = created.id
    goalsCreated += 1
  }

  let habits = await listUserHabits(supabase, userId)
  const habitIndex = indexHabitsByNormalizedName(habits)
  const habitIds: Record<string, string> = {}
  let habitsCreated = 0
  let habitsRenamed = 0
  let habitsUpdated = 0

  for (const goalSpec of ALPHA_PORTFOLIO_GOALS) {
    for (const habitSpec of goalSpec.habits) {
      const result = await ensureHabit(supabase, userId, habitSpec, habitIndex)
      habitIds[habitSpec.name] = result.habit.id
      if (result.created) {
        habitsCreated += 1
      }
      if (result.renamed) {
        habitsRenamed += 1
      }
      if (result.updated) {
        habitsUpdated += 1
      }
    }
  }

  habits = await listUserHabits(supabase, userId)
  let associationsCreated = 0

  for (const goalSpec of ALPHA_PORTFOLIO_GOALS) {
    const goalId = goalIds[goalSpec.title]
    if (!goalId) {
      continue
    }

    for (const habitSpec of goalSpec.habits) {
      const habitId = habitIds[habitSpec.name]
      if (!habitId) {
        continue
      }

      const currentGoalId = await repository.fetchGoalForHabit(habitId, userId)
      if (currentGoalId?.id === goalId) {
        continue
      }

      if (currentGoalId && currentGoalId.id !== goalId) {
        await repository.dissociateHabit(habitId, userId)
      }

      await repository.associateHabit(goalId, userId, habitId)
      associationsCreated += 1
    }
  }

  const relationshipRepository = createSupabaseHabitRelationshipRepository(supabase)
  const relationshipInputs = resolveAlphaPortfolioRelationshipSpecs(habitIds, userId)
  let relationshipsCreated = 0

  for (const input of relationshipInputs) {
    const existing = await relationshipRepository.findByEdge(
      input.userId,
      input.sourceHabitId,
      input.targetHabitId,
      input.relationshipType
    )
    if (existing) {
      continue
    }

    await relationshipRepository.create(input)
    relationshipsCreated += 1
  }

  const relationshipsRemoved = await removeObsoleteProjectEquivalentRelationships({
    repository: relationshipRepository,
    userId,
    habitNameById: Object.fromEntries(
      Object.entries(habitIds).map(([habitName, habitId]) => [habitId, habitName])
    ),
  })

  const habitsRetired = await retireReplacedPortfolioHabits(supabase, userId, relationshipInputs)

  const refreshedGoals = await repository.list(userId, { includeArchived: true })
  let completionGroupsUpdated = 0

  for (const goalSpec of ALPHA_PORTFOLIO_GOALS) {
    const goalId = goalIds[goalSpec.title]
    if (!goalId) {
      continue
    }

    const goal = refreshedGoals.find((item) => item.id === goalId)
    if (!goal) {
      continue
    }

    const updated = await ensureGoalCompletionGroups(repository, goal, goalSpec, habitIds)
    if (updated) {
      completionGroupsUpdated += 1
    }
  }

  return {
    goalsCreated,
    habitsCreated,
    habitsRenamed,
    habitsUpdated,
    associationsCreated,
    relationshipsCreated,
    relationshipsRemoved,
    habitsRetired,
    completionGroupsUpdated,
    goalIds,
    habitIds,
  }
}

async function retireReplacedPortfolioHabits(
  supabase: SupabaseClient<Database>,
  userId: string,
  relationshipInputs: ReturnType<typeof resolveAlphaPortfolioRelationshipSpecs>
): Promise<number> {
  const targetIds = [
    ...new Set(
      relationshipInputs
        .filter((input) => input.relationshipType === 'replaces')
        .map((input) => input.targetHabitId)
    ),
  ]

  let habitsRetired = 0

  for (const habitId of targetIds) {
    const { data: existing, error: loadError } = await supabase
      .from('habits')
      .select('is_active')
      .eq('id', habitId)
      .eq('user_id', userId)
      .maybeSingle()

    if (loadError) {
      throw new Error(`Failed to load habit for retirement: ${loadError.message}`)
    }

    if (!existing || existing.is_active === false) {
      continue
    }

    const { error: updateError } = await supabase
      .from('habits')
      .update({ is_active: false })
      .eq('id', habitId)
      .eq('user_id', userId)

    if (updateError) {
      throw new Error(`Failed to retire replaced habit: ${updateError.message}`)
    }

    habitsRetired += 1
  }

  return habitsRetired
}
