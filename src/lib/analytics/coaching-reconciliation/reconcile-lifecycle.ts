import type { ScenarioCategory } from '@/lib/analytics/classification/types'

import type { CurrentFormOverviewItem } from '../current-form'
import type { WeaknessFinding } from '../weakness-findings'
import type { WeaknessLifecycleRecord } from '../weakness-lifecycle'
import type {
  CategorySessionEvidence,
  CoachingAlignment,
  NarrativeHint,
  RecoveryCredit,
  ReconciledCategoryState,
} from './types'

const CORE_CATEGORIES: ScenarioCategory[] = [
  'clicking',
  'tracking',
  'switching',
  'movement',
]

function resolveCoachingAlignment(input: {
  lifecycleState: ReconciledCategoryState['lifecycleState']
  formStatus: ReconciledCategoryState['formStatus']
  formTrend: ReconciledCategoryState['formTrend']
  sessionEvidence: ReconciledCategoryState['sessionEvidence']
  hasActiveWeakness: boolean
  recoveryCredit: number
}): CoachingAlignment {
  const recoveringForm =
    input.formStatus === 'RECOVERING' && input.formTrend === 'improving'
  const positiveSession =
    input.sessionEvidence === 'strong' || input.sessionEvidence === 'moderate'

  if (
    input.lifecycleState === 'improving' ||
    input.lifecycleState === 'resolved' ||
    recoveringForm ||
    (positiveSession && input.recoveryCredit >= 45)
  ) {
    if (
      input.hasActiveWeakness &&
      (input.formStatus === 'BELOW_BASELINE' || input.formTrend === 'declining')
    ) {
      return 'conflicted'
    }
    return 'recovering'
  }

  return 'aligned'
}

function resolveNarrativeHint(input: {
  alignment: CoachingAlignment
  lifecycleState: ReconciledCategoryState['lifecycleState']
  recoveryCredit: number
  sessionEvidence: ReconciledCategoryState['sessionEvidence']
  hasActiveWeakness: boolean
  formStatus: ReconciledCategoryState['formStatus']
}): NarrativeHint {
  if (
    input.alignment === 'recovering' &&
    input.sessionEvidence !== 'none' &&
    input.recoveryCredit >= 50
  ) {
    return 'consolidation'
  }

  if (
    input.lifecycleState === 'improving' ||
    input.lifecycleState === 'resolved' ||
    input.formStatus === 'RECOVERING'
  ) {
    return 'recovery'
  }

  if (input.formStatus === 'NEAR_PEAK' || input.recoveryCredit >= 40) {
    return 'reinforcement'
  }

  if (input.hasActiveWeakness) {
    return 'decline'
  }

  return 'neglect'
}

export function reconcileWeaknessLifecycle(input: {
  baseLifecycle: WeaknessLifecycleRecord[]
  recoveryCredits: RecoveryCredit[]
  activeWeaknesses: WeaknessFinding[]
  referenceDate: string
}): WeaknessLifecycleRecord[] {
  const baseByCategory = new Map(
    input.baseLifecycle.map((record) => [record.category, record])
  )
  const creditByCategory = new Map(
    input.recoveryCredits.map((credit) => [credit.category, credit])
  )

  const records: WeaknessLifecycleRecord[] = []

  for (const category of CORE_CATEGORIES) {
    const base = baseByCategory.get(category)
    const credit = creditByCategory.get(category)

    if (!base && credit?.suggestedState === 'resolved') {
      records.push({
        category,
        state: 'resolved',
        stateSince: null,
        resolvedAt: input.referenceDate,
        evidence: [
          ...credit.evidence,
          'Recovery credit applied — category no longer treated as actively weak.',
        ],
        activeWeaknessScore: null,
      })
      continue
    }

    if (!base) continue

    let state = base.state

    if (credit) {
      if (base.state === 'active' && credit.suggestedState !== 'active') {
        state = credit.suggestedState === 'resolved' ? 'improving' : credit.suggestedState
      } else if (
        base.state === 'improving' &&
        credit.suggestedState === 'resolved' &&
        credit.creditScore >= 65
      ) {
        state = 'resolved'
      } else if (
        base.state === 'active' &&
        credit.creditScore >= 45 &&
        (credit.formSupport || credit.practiceSupport)
      ) {
        state = 'improving'
      }
    }

    records.push({
      ...base,
      state,
      resolvedAt: state === 'resolved' ? input.referenceDate : null,
      evidence: [...base.evidence, ...(credit?.evidence ?? [])],
    })
  }

  return records.sort((a, b) => a.category.localeCompare(b.category))
}

export function buildReconciledCategoryStates(input: {
  currentForm: CurrentFormOverviewItem[]
  sessionEvidence: CategorySessionEvidence[]
  recoveryCredits: RecoveryCredit[]
  lifecycle: WeaknessLifecycleRecord[]
  activeWeaknesses: WeaknessFinding[]
}): ReconciledCategoryState[] {
  const formByCategory = new Map(
    input.currentForm.map((item) => [item.category, item])
  )
  const evidenceByCategory = new Map(
    input.sessionEvidence.map((item) => [item.category, item])
  )
  const creditByCategory = new Map(
    input.recoveryCredits.map((item) => [item.category, item])
  )
  const lifecycleByCategory = new Map(
    input.lifecycle.map((item) => [item.category, item])
  )
  const activeByCategory = new Map(
    input.activeWeaknesses.map((item) => [item.category, item])
  )

  return CORE_CATEGORIES.map((category) => {
    const form = formByCategory.get(category)
    const evidence = evidenceByCategory.get(category)
    const credit = creditByCategory.get(category)
    const lifecycle = lifecycleByCategory.get(category)
    const hasActiveWeakness = activeByCategory.has(category)

    const lifecycleState = lifecycle?.state ?? null
    const recoveryCredit = credit?.creditScore ?? 0
    const sessionEvidenceStrength = evidence?.strongestOutcome ?? 'none'

    const coachingAlignment = resolveCoachingAlignment({
      lifecycleState,
      formStatus: form?.formStatus ?? null,
      formTrend: form?.trendDirection ?? null,
      sessionEvidence: sessionEvidenceStrength,
      hasActiveWeakness,
      recoveryCredit,
    })

    return {
      category,
      lifecycleState,
      formStatus: form?.formStatus ?? null,
      formTrend: form?.trendDirection ?? null,
      sessionEvidence: sessionEvidenceStrength,
      recoveryCredit,
      hasActiveWeakness,
      coachingAlignment,
      narrativeHint: resolveNarrativeHint({
        alignment: coachingAlignment,
        lifecycleState,
        recoveryCredit,
        sessionEvidence: sessionEvidenceStrength,
        hasActiveWeakness,
        formStatus: form?.formStatus ?? null,
      }),
    }
  })
}