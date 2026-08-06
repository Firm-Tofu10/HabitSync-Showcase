import type { SupabaseClient } from '@supabase/supabase-js'

import { setupAlphaPortfolio } from '@/lib/alpha/setup-alpha-portfolio'
import type { Database } from '@/lib/database.types'

import { buildAlphaPortfolioContract } from './contract'
import { detectPortfolioDrift } from './detect'
import { inspectPortfolio } from './inspect'
import {
  buildCategoryHealth,
  formatPortfolioRepairReport,
  resolveOverallStatus,
} from './report'
import type { PortfolioRepairOptions, PortfolioRepairReport } from './types'

/**
 * Deterministic Portfolio Repair Engine — Phase 1.
 *
 * Inspect → Detect → Repair → Verify → Report
 *
 * Never fabricates logs or completion. Reconciles portfolio structure with Alpha contract.
 */
export async function runPortfolioRepair(
  supabase: SupabaseClient<Database>,
  userId: string,
  options: PortfolioRepairOptions = { dryRun: true }
): Promise<PortfolioRepairReport> {
  const contract = buildAlphaPortfolioContract()
  const startedAt = options.referenceDate ?? new Date().toISOString()

  const snapshotBefore = await inspectPortfolio(supabase, userId, options.referenceDate)
  const driftBefore = detectPortfolioDrift(snapshotBefore, contract)

  let repairsApplied = null
  let snapshotAfter = snapshotBefore
  let driftAfter = driftBefore

  if (!options.dryRun) {
    const setupResult = await setupAlphaPortfolio(supabase, userId)
    repairsApplied = {
      goalsCreated: setupResult.goalsCreated,
      habitsCreated: setupResult.habitsCreated,
      habitsRenamed: setupResult.habitsRenamed,
      habitsUpdated: setupResult.habitsUpdated,
      associationsCreated: setupResult.associationsCreated,
      relationshipsCreated: setupResult.relationshipsCreated,
      relationshipsRemoved: setupResult.relationshipsRemoved,
      habitsRetired: setupResult.habitsRetired,
      completionGroupsUpdated: setupResult.completionGroupsUpdated,
    }

    snapshotAfter = await inspectPortfolio(supabase, userId, options.referenceDate)
    driftAfter = detectPortfolioDrift(snapshotAfter, contract)
  }

  const portfolioHealth = buildCategoryHealth(driftAfter)
  const overallStatus = resolveOverallStatus({
    mode: options.dryRun ? 'dry_run' : 'write',
    driftBefore,
    driftAfter,
    repairsApplied: repairsApplied !== null,
  })

  const report: PortfolioRepairReport = {
    userId,
    mode: options.dryRun ? 'dry_run' : 'write',
    inspectedAt: snapshotBefore.inspectedAt,
    completedAt: startedAt,
    overallStatus,
    portfolioHealth,
    driftBefore,
    driftAfter,
    repairsApplied,
    summary: '',
  }

  report.summary = formatPortfolioRepairReport(report)
  return report
}

export async function verifyPortfolioRepair(
  supabase: SupabaseClient<Database>,
  userId: string,
  referenceDate?: string
): Promise<{ healthy: boolean; drift: ReturnType<typeof detectPortfolioDrift> }> {
  const snapshot = await inspectPortfolio(supabase, userId, referenceDate)
  const drift = detectPortfolioDrift(snapshot)
  return {
    healthy: drift.length === 0,
    drift,
  }
}
