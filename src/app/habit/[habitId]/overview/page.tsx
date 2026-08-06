'use client'

import { useMemo } from 'react'

import { useCanonicalTemporalContext } from '@/contexts/CanonicalTemporalContext'
import { useCapacityEvents } from '@/hooks/useCapacityEvents'
import { useDailyContext } from '@/hooks/useDailyContext'
import { useTrainingIntent } from '@/hooks/useTrainingIntent'

import { SuggestedSessionOrderView } from '@/components/analytics/SuggestedSessionOrderView'
import { AICoachSummaryView } from '@/components/analytics/AICoachSummaryView'
import { CoachingInsightsView } from '@/components/analytics/CoachingInsightsView'
import { CoachNarrativesView } from '@/components/analytics/CoachNarrativesView'
import { CurrentFormOverviewSummary } from '@/components/analytics/CurrentFormOverviewSummary'
import { SessionContextOverviewSummary } from '@/components/analytics/SessionContextOverviewSummary'
import { PracticeRecommendationsView } from '@/components/analytics/PracticeRecommendationsView'
import { WeaknessDetectionView } from '@/components/analytics/WeaknessDetectionView'
import { CollapsibleContentPanel } from '@/components/layout/CollapsibleContentPanel'
import { ContentPanel } from '@/components/layout/ContentPanel'
import {
  DashboardHero,
  DashboardStat,
  DashboardStatStrip,
} from '@/components/layout/dashboard-layout'
import { AimVisualSummary } from '@/components/visualizations/integration'
import { PageHeader } from '@/components/layout/HabitShell'
import { useHabitContext } from '@/contexts/HabitContext'
import { groupCategoryTrendSummaries } from '@/lib/analytics/category-trends'
import { filterPerformanceLogs } from '@/lib/analytics/consistency-only-logs'
import {
  buildAimHabitPlatformSummaryFromData,
  getActivityArchetypeOrDefault,
  resolveHabitArchetypeConfiguration,
} from '@/lib/archetypes'
import { HierarchicalStreakSummary } from '@/components/presentation/HierarchicalStreakSummary'
import { PRESENTATION_TERMINOLOGY } from '@/lib/presentation/terminology'
import {
  extractPracticeRecommendations,
  presentCoachNarratives,
  presentCoachingInsights,
  presentCurrentFormFromPlatform,
  presentHabitReadinessProfile,
  presentIntentPlanFromCoaching,
} from '@/lib/archetypes/overview-presentation'
import { DailyContextQuickForm } from '@/components/human-performance/DailyContextQuickForm'
import { PersonalWarmupSummaryView } from '@/components/training-intent/PersonalWarmupSummaryView'
import { TrainingIntentReadinessView } from '@/components/training-intent/TrainingIntentReadinessView'
import { ReadinessCalibrationSummaryView } from '@/components/training-intent/ReadinessCalibrationSummaryView'
import {
  buildAdaptiveWarmupPlan,
  buildCalibratedReadinessProfile,
  buildPersonalWarmupSummary,
  buildReadinessCalibrationSummary,
  buildWarmupProfileV2,
  getTrainingIntentProfile,
} from '@/lib/training-intent'
import {
  buildCoachingAttributionSupplements,
  buildHumanPerformanceProfile,
  enrichCoachNarratives,
  generatePerformanceAttributions,
} from '@/lib/human-performance'
import { habitSectionPath } from '@/lib/navigation/habit-routes'
import { LearningOverviewView } from '@/components/learning/LearningOverviewView'
import { PersonalizationContextPanel } from '@/components/profile/PersonalizationContextPanel'
import { HabitOverviewLayout } from '@/components/habits/HabitOverviewLayout'
import { RecentActivityTimeline } from '@/components/habits/RecentActivityTimeline'
import { AimQuickLogForm } from '@/components/aim-training/AimQuickLogForm'
import { LoggingWithNotToday } from '@/components/logging/LoggingWithNotToday'
import { useDeleteRecentActivityLog } from '@/hooks/useDeleteRecentActivityLog'
import { buildRecentActivityForArchetype } from '@/lib/presentation/recent-activity-timeline'
import Link from 'next/link'
import { WaterIntakeOverviewView } from '@/components/water-intake/WaterIntakeOverviewView'
import { CustomHabitOverviewView } from '@/components/checkoff/CustomHabitOverviewView'
import { SleepOverviewView } from '@/components/sleep/SleepOverviewView'

export default function HabitOverviewPage() {
  const { habit } = useHabitContext()

  const isSleepHabit =
    habit?.activity_archetype_id === 'sleep' ||
    habit?.name.trim().toLowerCase() === 'sleep'

  if (habit?.activity_archetype_id === 'water_intake') {
    return <WaterIntakeOverviewView />
  }

  if (isSleepHabit) {
    return <SleepOverviewView />
  }

  if (habit?.activity_archetype_id === 'learning') {
    return <LearningOverviewView />
  }

  if (habit?.activity_archetype_id === 'custom') {
    return <CustomHabitOverviewView />
  }

  return <AimTrainingHabitOverview />
}

function AimTrainingHabitOverview() {
  const {
    habit,
    habitId,
    logs,
    sessions,
    analyticsLoading,
    categoryTrendSummaries,
    categorySessionContextSignals,
    sessionContextOverviewItems,
    practiceBlocks,
  } = useHabitContext()

  const { deleteLog, deletingLogId } = useDeleteRecentActivityLog()
  const temporal = useCanonicalTemporalContext()
  const referenceDate = temporal.presentationReferenceDate
  const { buildContext: buildCapacityContext } = useCapacityEvents(
    habit?.user_id ?? null,
    temporal.capacityReferenceDate
  )
  const capacityContext = buildCapacityContext()

  const performanceLogs = useMemo(() => filterPerformanceLogs(logs), [logs])

  const archetypeConfigEarly = useMemo(
    () => (habit ? resolveHabitArchetypeConfiguration(habit) : null),
    [habit]
  )
  const intentProfile = useMemo(
    () => getTrainingIntentProfile(archetypeConfigEarly?.archetypeId),
    [archetypeConfigEarly]
  )
  const { intent: trainingIntent, setIntent: setTrainingIntent } = useTrainingIntent(
    habitId,
    intentProfile.defaultIntent
  )

  const { entries: dailyContextEntries } = useDailyContext(habitId)

  const platformSummary = useMemo(() => {
    if (!habit || analyticsLoading) {
      return null
    }

    return buildAimHabitPlatformSummaryFromData({
      habit,
      sessions,
      logs,
      referenceDate,
      selectedIntent: trainingIntent,
      userDeclaredIntent: true,
      capacity: capacityContext,
    })
  }, [
    habit,
    sessions,
    logs,
    referenceDate,
    trainingIntent,
    analyticsLoading,
    capacityContext,
  ])

  const {
    habitPerformance,
    habitSkill,
    habitCoaching,
  } = platformSummary ?? {}

  const categoryPerformanceRecords = habitPerformance?.categoryRecords ?? []
  const currentFormSummary = useMemo(
    () => (platformSummary ? presentCurrentFormFromPlatform(platformSummary) : []),
    [platformSummary]
  )

  const humanPerformanceProfile = useMemo(
    () =>
      buildHumanPerformanceProfile({
        logs,
        sessionContextOverview: sessionContextOverviewItems,
        dailyContextEntries,
        referenceDate,
      }),
    [logs, sessionContextOverviewItems, dailyContextEntries, referenceDate]
  )

  const readinessProfile = useMemo(
    () =>
      platformSummary
        ? presentHabitReadinessProfile(platformSummary.habitReadiness)
        : null,
    [platformSummary]
  )

  const coachingPrescriptionPlan = habitCoaching?.prescription
  const diversifiedRecommendations = useMemo(
    () => (habitCoaching ? extractPracticeRecommendations(habitCoaching) : []),
    [habitCoaching]
  )
  const weaknessFindings = habitCoaching?.prioritizedFindings ?? []
  const dailyCoachingSummary = habitCoaching?.dailySummary ?? null
  const coachingInsights = useMemo(
    () => (habitCoaching ? presentCoachingInsights(habitCoaching) : []),
    [habitCoaching]
  )
  const coachNarratives = useMemo(
    () => (habitCoaching ? presentCoachNarratives(habitCoaching) : []),
    [habitCoaching]
  )

  const categoryGroups = useMemo(
    () => groupCategoryTrendSummaries(categoryTrendSummaries),
    [categoryTrendSummaries]
  )

  const performanceAttributions = useMemo(
    () =>
      readinessProfile
        ? generatePerformanceAttributions({
            insights: coachingInsights,
            profile: humanPerformanceProfile,
            sessionContextOverview: sessionContextOverviewItems,
            dailyContextEntries,
            logs: performanceLogs,
          })
        : [],
    [
      coachingInsights,
      humanPerformanceProfile,
      sessionContextOverviewItems,
      dailyContextEntries,
      performanceLogs,
      readinessProfile,
    ]
  )

  const coachingAttributionSupplements = useMemo(
    () =>
      buildCoachingAttributionSupplements(coachingInsights, performanceAttributions),
    [coachingInsights, performanceAttributions]
  )

  const warmupProfileV2 = useMemo(
    () =>
      buildWarmupProfileV2({
        practiceBlocks,
        categorySignals: categorySessionContextSignals,
      }),
    [practiceBlocks, categorySessionContextSignals]
  )

  const calibratedReadiness = useMemo(
    () =>
      readinessProfile
        ? buildCalibratedReadinessProfile({
            baseReadiness: readinessProfile,
            practiceBlocks,
            warmupProfile: warmupProfileV2,
          })
        : null,
    [readinessProfile, practiceBlocks, warmupProfileV2]
  )

  const readinessCalibrationSummary = useMemo(
    () => (calibratedReadiness ? buildReadinessCalibrationSummary(calibratedReadiness) : null),
    [calibratedReadiness]
  )

  const reconciledRecommendations = diversifiedRecommendations

  const personalWarmupSummary = useMemo(
    () =>
      readinessProfile
        ? buildPersonalWarmupSummary({
            practiceBlocks,
            warmupProfile: warmupProfileV2,
            readiness: readinessProfile,
            intent: trainingIntent,
            recommendations: reconciledRecommendations,
          })
        : null,
    [
      practiceBlocks,
      warmupProfileV2,
      readinessProfile,
      trainingIntent,
      reconciledRecommendations,
    ]
  )

  const adaptiveWarmupPlan = useMemo(
    () =>
      buildAdaptiveWarmupPlan({
        warmupProfile: warmupProfileV2,
        recommendations: reconciledRecommendations,
      }),
    [warmupProfileV2, reconciledRecommendations]
  )

  const intentPlan = useMemo(
    () =>
      habitCoaching && readinessProfile
        ? presentIntentPlanFromCoaching({
            coaching: habitCoaching,
            intent: trainingIntent,
            readiness: readinessProfile,
          })
        : null,
    [habitCoaching, trainingIntent, readinessProfile]
  )

  const augmentedCoachNarratives = useMemo(
    () => enrichCoachNarratives(coachNarratives, performanceAttributions),
    [coachNarratives, performanceAttributions]
  )

  const archetypeConfig = useMemo(
    () => (habit ? resolveHabitArchetypeConfiguration(habit) : null),
    [habit]
  )

  if (!habit) {
    return (
      <PageHeader
        title="Overview"
        description="Loading habit…"
      />
    )
  }

  const archetypeName = getActivityArchetypeOrDefault(habit.activity_archetype_id).name

  return (
    <HabitOverviewLayout
      status={
        <DashboardHero>
          <PageHeader
            title={habit.name}
            description={
              archetypeConfig?.coachingSettings.enabled
                ? `${archetypeName} — today's coaching at a glance.`
                : `${archetypeName} — activity tracking dashboard.`
            }
          />
          <DashboardStatStrip>
            {platformSummary?.sharedPresentation ? (
              <>
                <DashboardStat
                  label={PRESENTATION_TERMINOLOGY.healthScore}
                  value={
                    <span style={{ color: platformSummary.sharedPresentation.healthScoreColor }}>
                      {platformSummary.sharedPresentation.healthScore}
                    </span>
                  }
                />
                <DashboardStat
                  label={PRESENTATION_TERMINOLOGY.health}
                  value={platformSummary.sharedPresentation.healthStateLabel}
                />
                <DashboardStat
                  label={PRESENTATION_TERMINOLOGY.consistency}
                  value={platformSummary.sharedPresentation.consistencyRateLabel}
                />
                <DashboardStat
                  label={PRESENTATION_TERMINOLOGY.streak}
                  value={
                    <HierarchicalStreakSummary
                      presentation={platformSummary.sharedPresentation.streak}
                      compact
                    />
                  }
                />
                {platformSummary.sharedPresentation.habitDayLabel ? (
                  <DashboardStat
                    label={PRESENTATION_TERMINOLOGY.habitDay}
                    value={platformSummary.sharedPresentation.habitDayLabel}
                  />
                ) : null}
                <DashboardStat
                  label={PRESENTATION_TERMINOLOGY.form}
                  value={
                    <span title={platformSummary.sharedPresentation.formDescription}>
                      {platformSummary.sharedPresentation.formLabel}
                    </span>
                  }
                />
                <DashboardStat
                  label={PRESENTATION_TERMINOLOGY.readiness}
                  value={`${platformSummary.sharedPresentation.readinessStateLabel} (${platformSummary.sharedPresentation.readinessScore})`}
                />
              </>
            ) : null}
            <DashboardStat label="Sessions" value={sessions.length} />
            <DashboardStat label="Categories" value={categoryGroups.length} />
            <DashboardStat
              label="Recommendations"
              value={diversifiedRecommendations.length}
            />
            {habit.category && <DashboardStat label="Category" value={habit.category} />}
          </DashboardStatStrip>
        </DashboardHero>
      }
      quickLog={
        <LoggingWithNotToday>
          <AimQuickLogForm />
        </LoggingWithNotToday>
      }
      recentActivity={
        <RecentActivityTimeline
          items={buildRecentActivityForArchetype({ archetypeId: 'aim_training', logs })}
          loading={analyticsLoading}
          currentHabitDay={referenceDate}
          onDeleteLog={deleteLog}
          deletingLogId={deletingLogId}
        />
      }
      progress={
        <AimVisualSummary
          loading={analyticsLoading}
          sessions={sessions}
          currentForm={currentFormSummary}
          categoryRecords={categoryPerformanceRecords}
          categoryTrendSummaries={categoryTrendSummaries}
          recommendations={diversifiedRecommendations}
          prescription={coachingPrescriptionPlan}
          readiness={readinessProfile}
          logs={logs}
          dailySummary={dailyCoachingSummary}
          intent={trainingIntent}
          supportedIntents={intentProfile.supportedIntents}
          intentAliases={intentProfile.intentAliases}
          onIntentChange={setTrainingIntent}
          referenceDate={referenceDate}
          habitSkill={habitSkill}
          habitId={habitId}
        />
      }
      analytics={
        <>
          <CollapsibleContentPanel
            title="Why — readiness & intent detail"
            description="Expand for intent plan, calibration, and warm-up overlays that explain readiness (not parallel coaching)."
            defaultExpanded={false}
          >
            {!analyticsLoading && readinessProfile && intentPlan && (
              <div style={{ display: 'grid', gap: 20 }}>
                <section>
                  <h3 style={{ margin: '0 0 8px', fontSize: 15 }}>Intent plan</h3>
                  <TrainingIntentReadinessView
                    intent={trainingIntent}
                    onIntentChange={setTrainingIntent}
                    supportedIntents={intentProfile.supportedIntents}
                    readiness={readinessProfile}
                    calibratedReadiness={calibratedReadiness ?? undefined}
                    plan={intentPlan}
                    adaptiveWarmup={
                      trainingIntent === 'WARMUP' ? adaptiveWarmupPlan : undefined
                    }
                    showDetails
                  />
                </section>
                {readinessCalibrationSummary && calibratedReadiness && (
                  <section>
                    <h3 style={{ margin: '0 0 8px', fontSize: 15 }}>Readiness calibration</h3>
                    <ReadinessCalibrationSummaryView
                      summary={readinessCalibrationSummary}
                      calibrated={calibratedReadiness}
                      showDetails
                    />
                  </section>
                )}
                {personalWarmupSummary && (
                  <section>
                    <h3 style={{ margin: '0 0 8px', fontSize: 15 }}>Warm-up</h3>
                    <PersonalWarmupSummaryView summary={personalWarmupSummary} showDetails />
                  </section>
                )}
              </div>
            )}
          </CollapsibleContentPanel>

          <CollapsibleContentPanel
            title="Performance — session context detail"
            description="Deeper session-context and form tables. Current Form summary already appears above in Current State."
            defaultExpanded={false}
          >
            {!analyticsLoading && (
              <div style={{ display: 'grid', gap: 20 }}>
                <section>
                  <h3 style={{ margin: '0 0 8px', fontSize: 15 }}>Form table</h3>
                  <CurrentFormOverviewSummary items={currentFormSummary} />
                </section>
                <section>
                  <h3 style={{ margin: '0 0 8px', fontSize: 15 }}>Session context</h3>
                  <SessionContextOverviewSummary items={sessionContextOverviewItems} />
                </section>
                <p style={{ margin: 0, fontSize: 13 }}>
                  Detailed category and human performance analysis is available in{' '}
                  <Link href={habitSectionPath(habitId, 'analytics')}>Analytics</Link>.
                </p>
              </div>
            )}
          </CollapsibleContentPanel>

          <CollapsibleContentPanel
            title="Coaching — full prescription detail"
            description="Recommendations, insights, weakness signals, narratives, and session order from CoachingResult."
            defaultExpanded={false}
          >
            {!analyticsLoading && platformSummary && coachingPrescriptionPlan && (
              <div style={{ display: 'grid', gap: 20 }}>
                <section>
                  <h3 style={{ margin: '0 0 8px', fontSize: 15 }}>Narratives</h3>
                  <AICoachSummaryView narratives={augmentedCoachNarratives} />
                </section>
                <section>
                  <h3 style={{ margin: '0 0 8px', fontSize: 15 }}>Recommendations</h3>
                  <PracticeRecommendationsView plan={coachingPrescriptionPlan} />
                  <div style={{ marginTop: 12 }}>
                    <SuggestedSessionOrderView plan={coachingPrescriptionPlan} />
                  </div>
                </section>
                <section>
                  <h3 style={{ margin: '0 0 8px', fontSize: 15 }}>Insights</h3>
                  <CoachingInsightsView
                    insights={coachingInsights}
                    attributionSupplements={coachingAttributionSupplements}
                  />
                  <p style={{ margin: '8px 0 0', fontSize: 13 }}>
                    For deeper insight exploration, see{' '}
                    <Link href={habitSectionPath(habitId, 'analytics')}>Analytics</Link>.
                  </p>
                </section>
                <section>
                  <h3 style={{ margin: '0 0 8px', fontSize: 15 }}>Weakness signals</h3>
                  <WeaknessDetectionView findings={weaknessFindings} />
                </section>
                <section>
                  <h3 style={{ margin: '0 0 8px', fontSize: 15 }}>Evidence & narratives</h3>
                  <CoachNarrativesView narratives={augmentedCoachNarratives} />
                  <p style={{ margin: '8px 0 0', fontSize: 13 }}>
                    For expanded evidence context, see{' '}
                    <Link href={habitSectionPath(habitId, 'analytics')}>Analytics</Link>.
                  </p>
                </section>
              </div>
            )}
          </CollapsibleContentPanel>

          <CollapsibleContentPanel
            title="Daily Context"
            description="Optional sleep, focus, energy, and gym signals — stored separately from sessions."
            defaultExpanded={false}
          >
            <DailyContextQuickForm habitId={habitId} />
          </CollapsibleContentPanel>
        </>
      }
      history={
        <ContentPanel
          variant="compact"
          title="Quick links"
          description="Detailed analytics, session history, and imports."
        >
          <ul style={{ margin: 0, paddingLeft: 20, fontSize: 14, lineHeight: 1.8 }}>
            <li>
              <Link href={habitSectionPath(habitId, 'analytics')}>View full analytics</Link>
            </li>
            <li>
              <Link href={habitSectionPath(habitId, 'history')}>Browse session history</Link>
            </li>
            <li>
              <Link href={habitSectionPath(habitId, 'import')}>Import Kovaaks CSVs</Link>
            </li>
          </ul>
        </ContentPanel>
      }
      footer={<PersonalizationContextPanel archetypeId="aim_training" />}
    />
  )
}
