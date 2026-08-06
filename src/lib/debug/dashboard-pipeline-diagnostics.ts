import type { DashboardPipelineTraceReport, DashboardPipelineDivergence } from './dashboard-pipeline-trace'

export function formatDashboardPipelineDivergence(
  report: DashboardPipelineTraceReport
): Record<string, unknown> | null {
  if (!report.divergence) {
    return null
  }

  const composeStage = report.stages.find((stage) => stage.stage === 'compose_todays_focus')
  const platformStage = report.stages.find((stage) => stage.stage === 'platform_summaries')
  const composeValues = composeStage?.values ?? {}
  const platformValues = platformStage?.values ?? {}

  return {
    stage: report.divergence.stage,
    field: report.divergence.field,
    expected: report.divergence.expected,
    actual: report.divergence.actual,
    module: report.divergence.module,
    function: report.divergence.function,
    reason: report.divergence.reason,
    candidatePoolHabitIds: report.candidatePoolHabitIds,
    remainingHabitIds: composeValues.remainingHabitIds ?? report.divergence.remainingHabitIds ?? [],
    completedHabitIds: composeValues.completedTodayHabitIds ?? report.divergence.completedHabitIds ?? [],
    planningHabitIds: composeValues.needsPlanningHabitIds ?? report.divergence.planningHabitIds ?? [],
    summaryIds: platformValues.todayHabitIds ?? report.divergence.summaryIds ?? [],
    summaryIdentityHashes:
      platformValues.summaryIdentityHashes ?? report.divergence.summaryIdentityHashes ?? [],
    remainingFocusCardCount: report.remainingFocusItems.length,
    remainingFocusItems: report.remainingFocusItems.map((item) => ({
      habitId: item.habitId,
      habitName: item.habitName,
      objectIdentityHash: item.objectIdentityHash,
      expectationSatisfied: item.expectationSatisfied,
      evaluationState: item.evaluationState,
      progressCount: item.progressCount,
      targetCount: item.targetCount,
    })),
  }
}

export function logDashboardPipelineTrace(report: DashboardPipelineTraceReport): void {
  if (process.env.NODE_ENV === 'production') {
    return
  }

  console.group('[DashboardPipelineTrace]')
  console.info('Reference date:', report.referenceDate)
  console.info('Summary pipeline paths:', report.summaryPipelinePaths)

  for (const stage of report.stages) {
    console.group(`${stage.stage} · ${stage.module} · ${stage.function}`)
    if (stage.whyNewObject) {
      console.info('New object:', stage.whyNewObject)
    }
    console.table(stage.values)
    console.groupEnd()
  }

  if (report.remainingFocusItems.length > 0) {
    console.group('Remaining Focus cards')
    console.table(report.remainingFocusItems)
    console.groupEnd()
  }

  const divergenceDetail = formatDashboardPipelineDivergence(report)

  if (divergenceDetail) {
    // Same-content / different-ref props are expected when React re-renders reassemble
    // arrays — only treat content mismatches as real architectural divergence.
    const isPropsReferenceOnly =
      report.divergence?.stage === 'dashboard_props' &&
      report.divergence.reason.includes('duplicate pipeline assembly')

    if (isPropsReferenceOnly) {
      console.info(
        '[DASHBOARD PIPELINE] Props identity differs (same content) — expected React remount / reassembly; not a contract violation.',
        divergenceDetail
      )
    } else {
      console.error('[DASHBOARD PIPELINE DIVERGENCE]', divergenceDetail)
    }
  } else {
    console.info('[DASHBOARD PIPELINE OK] Focus output matches render model and dashboard props.')
  }

  console.groupEnd()
}

export function isTruePipelineContractViolation(divergence: DashboardPipelineDivergence | null): boolean {
  if (!divergence) {
    return false
  }

  if (divergence.stage === 'dashboard_props') {
    return !divergence.reason.includes('duplicate pipeline assembly')
  }

  return true
}
