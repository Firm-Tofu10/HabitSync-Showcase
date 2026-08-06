import type { ScenarioCategory } from '@/lib/analytics/classification/types'
import type { CoachNarrative } from '../ai-coaching'
import type { CoachingInsight } from '../coaching-insights'
import type { FormStatus, PerformanceRecord } from '../current-form'
import type { DailyCoachingSummary } from '../daily-coaching-summary'
import type { EvaluationDashboard } from '../evaluation-framework'
import type { PracticeGraceStatus } from '../practice-grace'
import type { PracticeRecommendation } from '../practice-recommendations'
import type { PracticeBlock, SessionContextOverviewItem } from '../session-context'
import type { StabilizedTrendMetadata } from '../trend-stabilization'
import type { CategoryTrendSummary, LogDisplayRecord, TrendDirection } from '../types'
import type { WeaknessFinding } from '../weakness-findings'
import type {
  WeaknessLifecycleRecord,
  WeaknessLifecycleState,
} from '../weakness-lifecycle'
import type { CurrentFormOverviewItem } from '../current-form'

export type SessionEvidenceStrength = 'strong' | 'moderate' | 'weak' | 'none'

export type CategorySessionEvidence = {
  category: ScenarioCategory
  recentBlockCount: number
  positiveBlockCount: number
  lastPracticeDate: string | null
  daysSinceLastPractice: number | null
  averageScoreImprovementPercent: number | null
  strongestOutcome: SessionEvidenceStrength
  recentScenarios: string[]
}

export type RecoveryCredit = {
  category: ScenarioCategory
  creditScore: number
  formSupport: boolean
  practiceSupport: boolean
  trendSupport: boolean
  suggestedState: WeaknessLifecycleState
  evidence: string[]
}

export type CoachingAlignment = 'aligned' | 'conflicted' | 'recovering'

export type NarrativeHint =
  | 'recovery'
  | 'consolidation'
  | 'reinforcement'
  | 'decline'
  | 'neglect'

export type ReconciledCategoryState = {
  category: ScenarioCategory
  lifecycleState: WeaknessLifecycleState | null
  formStatus: FormStatus | null
  formTrend: TrendDirection | null
  sessionEvidence: SessionEvidenceStrength
  recoveryCredit: number
  hasActiveWeakness: boolean
  coachingAlignment: CoachingAlignment
  narrativeHint: NarrativeHint
}

export type CoachingReconciliationInput = {
  weaknessFindings: WeaknessFinding[]
  baseLifecycle: WeaknessLifecycleRecord[]
  currentForm: CurrentFormOverviewItem[]
  practiceBlocks: PracticeBlock[]
  coachingTrendSummaries: CategoryTrendSummary[]
  stabilizedMetadata: StabilizedTrendMetadata[]
  logs: LogDisplayRecord[]
  baseRecommendations: PracticeRecommendation[]
  baseInsights: CoachingInsight[]
  evaluationDashboard: EvaluationDashboard
  sessionContext: SessionContextOverviewItem[]
  graceStatuses: PracticeGraceStatus[]
  categoryPerformanceRecords: PerformanceRecord[]
  referenceDate?: string
  recentEvidenceLookbackDays?: number
}

export type ReconciledCoachingOutput = {
  categoryStates: ReconciledCategoryState[]
  lifecycle: WeaknessLifecycleRecord[]
  recommendations: PracticeRecommendation[]
  insights: CoachingInsight[]
  dailySummary: DailyCoachingSummary
  narratives: CoachNarrative[]
  recoveryCredits: RecoveryCredit[]
  sessionEvidence: CategorySessionEvidence[]
}
