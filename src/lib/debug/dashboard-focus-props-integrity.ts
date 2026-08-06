import type {
  FocusPlanningRecommendation,
  FocusRecommendation,
  TodaysFocusPresentation,
} from '@/lib/focus'

export type DashboardFocusPropsIntegrityIssue = {
  field: string
  expected: unknown
  actual: unknown
  expectedRef: string
  actualRef: string
  sameReference: boolean
  sameContent: boolean
  propertyDifferences: string[]
  module: string
  function: string
  reason: string
  severity: 'error' | 'warn'
}

export type DashboardFocusPropsIntegrityReport = {
  status: 'ok' | 'warn' | 'error'
  issues: DashboardFocusPropsIntegrityIssue[]
}

function refLabel(value: unknown): string {
  if (value == null) {
    return String(value)
  }
  if (Array.isArray(value)) {
    return `Array(${value.length})@${objectRefId(value)}`
  }
  if (typeof value === 'object') {
    return `${value.constructor.name}@${objectRefId(value)}`
  }
  return String(value)
}

function objectRefId(value: object): string {
  if ('habitId' in value && typeof (value as { habitId?: unknown }).habitId === 'string') {
    return (value as { habitId: string }).habitId.slice(0, 8)
  }
  return 'ref'
}

function habitIdsFromRecommendations(
  items: readonly FocusRecommendation[] | readonly FocusPlanningRecommendation[]
): string[] {
  return items.map((item) => item.habitId)
}

function compareHabitIdLists(expected: string[], actual: string[]): string[] {
  const differences: string[] = []
  if (expected.join(',') !== actual.join(',')) {
    differences.push(`habitIds expected [${expected.join(', ')}] actual [${actual.join(', ')}]`)
  }
  return differences
}

function analyzeArrayField(input: {
  field: string
  canonical: readonly FocusRecommendation[] | readonly FocusPlanningRecommendation[]
  bound: readonly FocusRecommendation[] | readonly FocusPlanningRecommendation[]
  module: string
  function: string
  reasonPrefix: string
}): DashboardFocusPropsIntegrityIssue | null {
  const sameReference = input.bound === input.canonical
  const expectedIds = habitIdsFromRecommendations(input.canonical)
  const actualIds = habitIdsFromRecommendations(input.bound)
  const sameContent = expectedIds.join(',') === actualIds.join(',')
  const propertyDifferences = compareHabitIdLists(expectedIds, actualIds)

  if (sameReference) {
    return null
  }

  return {
    field: input.field,
    expected: expectedIds,
    actual: actualIds,
    expectedRef: refLabel(input.canonical),
    actualRef: refLabel(input.bound),
    sameReference,
    sameContent,
    propertyDifferences,
    module: input.module,
    function: input.function,
    reason: sameContent
      ? `${input.reasonPrefix} Content matches but object reference differs — duplicate pipeline assembly.`
      : `${input.reasonPrefix} Content and object reference both differ — true props divergence.`,
    severity: sameContent ? 'warn' : 'error',
  }
}

/** Detailed integrity analysis for canonical Focus output vs dashboard-bound props. */
export function analyzeDashboardFocusPropsIntegrity(
  canonical: TodaysFocusPresentation,
  bound: {
    remaining: readonly FocusRecommendation[]
    completedToday: readonly FocusRecommendation[]
    needsPlanningNextPeriod: readonly FocusPlanningRecommendation[]
    progress: TodaysFocusPresentation['progress']
  }
): DashboardFocusPropsIntegrityReport {
  const issues: DashboardFocusPropsIntegrityIssue[] = []

  const remainingIssue = analyzeArrayField({
    field: 'remaining',
    canonical: canonical.remaining,
    bound: bound.remaining,
    module: 'src/components/dashboard/GlobalDashboardView.tsx',
    function: 'DashboardTodaysFocusSection',
    reasonPrefix: 'Remaining Focus props',
  })
  if (remainingIssue) {
    issues.push(remainingIssue)
  }

  const completedIssue = analyzeArrayField({
    field: 'completedToday',
    canonical: canonical.completedToday,
    bound: bound.completedToday,
    module: 'src/components/dashboard/GlobalDashboardView.tsx',
    function: 'DashboardTodaysFocusSection',
    reasonPrefix: 'Completed Today props',
  })
  if (completedIssue) {
    issues.push(completedIssue)
  }

  const planningIssue = analyzeArrayField({
    field: 'needsPlanningNextPeriod',
    canonical: canonical.needsPlanningNextPeriod,
    bound: bound.needsPlanningNextPeriod,
    module: 'src/components/dashboard/GlobalDashboardView.tsx',
    function: 'DashboardTodaysFocusSection',
    reasonPrefix: 'Needs Planning props',
  })
  if (planningIssue) {
    issues.push(planningIssue)
  }

  if (bound.progress !== canonical.progress) {
    const sameContent =
      bound.progress.completed === canonical.progress.completed &&
      bound.progress.total === canonical.progress.total &&
      bound.progress.percent === canonical.progress.percent

    issues.push({
      field: 'progress',
      expected: canonical.progress,
      actual: bound.progress,
      expectedRef: refLabel(canonical.progress),
      actualRef: refLabel(bound.progress),
      sameReference: false,
      sameContent,
      propertyDifferences: sameContent
        ? []
        : [
            `completed ${canonical.progress.completed} vs ${bound.progress.completed}`,
            `total ${canonical.progress.total} vs ${bound.progress.total}`,
            `percent ${canonical.progress.percent} vs ${bound.progress.percent}`,
          ],
      module: 'src/components/dashboard/GlobalDashboardView.tsx',
      function: 'DashboardTodaysFocusSection',
      reason: sameContent
        ? 'Focus progress content matches but object reference differs — duplicate pipeline assembly.'
        : 'Focus progress content differs — true props divergence.',
      severity: sameContent ? 'warn' : 'error',
    })
  }

  if (issues.some((issue) => issue.severity === 'error')) {
    return { status: 'error', issues }
  }
  if (issues.length > 0) {
    return { status: 'warn', issues }
  }
  return { status: 'ok', issues: [] }
}

/** Backward-compatible helper — returns first error issue, or first warn, or null. */
export function verifyDashboardFocusPropsIntegrity(
  canonical: TodaysFocusPresentation,
  props: {
    remaining: readonly FocusRecommendation[]
    completedToday: readonly FocusRecommendation[]
    needsPlanningNextPeriod?: readonly FocusPlanningRecommendation[]
    progress: TodaysFocusPresentation['progress']
  }
): DashboardFocusPropsIntegrityIssue | null {
  const report = analyzeDashboardFocusPropsIntegrity(canonical, {
    remaining: props.remaining,
    completedToday: props.completedToday,
    needsPlanningNextPeriod: props.needsPlanningNextPeriod ?? [],
    progress: props.progress,
  })

  if (report.status === 'ok') {
    return null
  }

  return report.issues.find((issue) => issue.severity === 'error') ?? report.issues[0] ?? null
}

export function logDashboardFocusPropsIntegrity(
  report: DashboardFocusPropsIntegrityReport
): void {
  if (process.env.NODE_ENV === 'production') {
    return
  }

  if (report.status === 'ok') {
    console.info('[DashboardFocusPropsIntegrity] OK — dashboard props match canonical Focus output.')
    return
  }

  for (const issue of report.issues) {
    const payload = {
      field: issue.field,
      expected: issue.expected,
      actual: issue.actual,
      expectedRef: issue.expectedRef,
      actualRef: issue.actualRef,
      sameReference: issue.sameReference,
      sameContent: issue.sameContent,
      propertyDifferences: issue.propertyDifferences,
      module: issue.module,
      function: issue.function,
      reason: issue.reason,
    }

    if (issue.severity === 'error') {
      console.error('[DashboardFocusPropsIntegrity]', payload)
    } else {
      console.warn('[DashboardFocusPropsIntegrity]', payload)
    }
  }
}
