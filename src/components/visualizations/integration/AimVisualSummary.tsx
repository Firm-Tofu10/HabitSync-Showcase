'use client'

import { useEffect, useMemo, useState } from 'react'

import type { CurrentFormOverviewItem, PerformanceRecord } from '@/lib/analytics/current-form'
import type { CoachingPrescriptionPlan } from '@/lib/analytics/coaching-prescription'
import type { DailyCoachingSummary } from '@/lib/analytics/daily-coaching-summary'
import type { PracticeRecommendation } from '@/lib/analytics/practice-recommendations'
import type { CategoryTrendSummary, LogDisplayRecord, SessionRecord } from '@/lib/analytics/types'
import { buildAimSkillFromSessions, type SkillResult } from '@/lib/skill'
import type { ReadinessProfile, TrainingIntent } from '@/lib/training-intent'
import {
  buildCategoryHealthModel,
  buildConsistencyCalendar,
  buildMetricTimeline,
  listMetricTimelineCategories,
  buildReadinessSnapshot,
  buildSkillProfile,
  buildWeaknessSnapshotFromPrescription,
  type MetricTimelineCategoryOption,
  type VisualizationModel,
} from '@/lib/visualization'

import { VisualizationRenderer } from '../VisualizationRenderer'
import { IntentSelector } from './IntentSelector'
import { OverviewNarrativeSection } from './OverviewNarrativeSection'
import { VisualizationGrid } from './VisualizationGrid'
import { WinConcernCard } from './WinConcernCard'
import {
  buildCurrentHealthSnapshot,
  pickPrimaryMetricName,
  withOverviewPresentation,
} from './model-helpers'

const ARCHETYPE_ID = 'aim_training'

export interface AimVisualSummaryProps {
  loading: boolean
  sessions: SessionRecord[]
  currentForm: CurrentFormOverviewItem[]
  categoryRecords: PerformanceRecord[]
  categoryTrendSummaries: CategoryTrendSummary[]
  /**
   * @deprecated Unused — the Weakness Snapshot reads `prescription`. Both derive
   * from the same `CoachingResult`; accepted only for backwards compatibility.
   */
  recommendations: PracticeRecommendation[]
  /** Canonical coaching prescription — sole source for the Weakness Snapshot. */
  prescription?: CoachingPrescriptionPlan | null
  readiness: ReadinessProfile | null
  logs: LogDisplayRecord[]
  dailySummary: DailyCoachingSummary | null
  intent: TrainingIntent
  supportedIntents: readonly TrainingIntent[]
  intentAliases?: Partial<Record<TrainingIntent, string>>
  onIntentChange: (intent: TrainingIntent) => void
  referenceDate?: string
  /** Spec-compliant Skill engine output — computed locally when omitted. */
  habitSkill?: SkillResult
  habitId?: string
}

/**
 * Overview visual layer for aim-training habits.
 * Shared information architecture: Current State → Why → Performance →
 * Long-Term Development → Coaching. Presentation only — no engine recalculation
 * except resolving `habitSkill` when omitted.
 */
export function AimVisualSummary({
  loading,
  sessions,
  currentForm,
  categoryRecords: _categoryRecords,
  categoryTrendSummaries,
  recommendations: _recommendations,
  prescription,
  readiness,
  logs,
  dailySummary,
  intent,
  supportedIntents,
  intentAliases,
  onIntentChange,
  referenceDate,
  habitSkill,
  habitId = 'local-overview',
}: AimVisualSummaryProps) {
  void _categoryRecords
  void _recommendations

  const resolvedSkill = useMemo(
    () =>
      habitSkill ??
      buildAimSkillFromSessions({
        habitId,
        sessions,
        categoryTrendSummaries,
        referenceDate,
      }),
    [habitSkill, habitId, sessions, categoryTrendSummaries, referenceDate]
  )

  const timelineMetricName = useMemo(() => pickPrimaryMetricName(sessions), [sessions])

  const timelineCategories = useMemo(
    () =>
      listMetricTimelineCategories(sessions, {
        metricName: timelineMetricName,
      }),
    [sessions, timelineMetricName]
  )

  const [timelineCategory, setTimelineCategory] = useState<
    MetricTimelineCategoryOption['category'] | null
  >(null)

  useEffect(() => {
    if (timelineCategories.length === 0) {
      setTimelineCategory(null)
      return
    }
    setTimelineCategory((current) => {
      if (current && timelineCategories.some((entry) => entry.category === current)) {
        return current
      }
      return timelineCategories[0].category
    })
  }, [timelineCategories])

  const timeline = useMemo<VisualizationModel>(() => {
    const categoryLabel =
      timelineCategory != null
        ? timelineCategories.find((entry) => entry.category === timelineCategory)?.label
        : undefined
    const useCategory = timelineCategory != null && timelineCategories.length > 0
    // When the category selector is visible, keep the title generic so the
    // focus control (not the card title) owns the active category label.
    const multiCategory = timelineCategories.length > 1

    return buildMetricTimeline(sessions, {
      id: useCategory
        ? `aim-performance-timeline-${timelineCategory}`
        : 'aim-performance-timeline',
      title:
        useCategory && !multiCategory
          ? `Performance Timeline · ${categoryLabel ?? timelineCategory}`
          : 'Performance Timeline',
      question: useCategory
        ? `Am I improving in ${categoryLabel ?? timelineCategory}?`
        : 'Am I improving recently?',
      metricName: timelineMetricName,
      archetypeId: ARCHETYPE_ID,
      category: useCategory ? timelineCategory ?? undefined : undefined,
    })
  }, [sessions, timelineMetricName, timelineCategory, timelineCategories])

  const skillProfile = useMemo<VisualizationModel>(() => {
    const profile = buildSkillProfile(resolvedSkill, {
      id: 'aim-skill-profile',
      title: 'Skill Profile',
      question: 'What capability am I building?',
      archetypeId: ARCHETYPE_ID,
    })
    return (
      withOverviewPresentation(profile, {
        description: 'Durable ability by category — strongest, developing, and weakest at a glance.',
      }) ?? profile
    )
  }, [resolvedSkill])

  const currentHealth = useMemo<VisualizationModel>(
    () =>
      buildCurrentHealthSnapshot(currentForm, {
        id: 'aim-current-health',
        title: 'Current Form',
        question: 'How am I performing right now?',
        archetypeId: ARCHETYPE_ID,
      }),
    [currentForm]
  )

  const categoryHealth = useMemo<VisualizationModel>(
    () =>
      buildCategoryHealthModel(currentForm, {
        id: 'aim-category-health',
        title: 'Current Form by Category',
        question: 'How am I performing in each category versus my own recent best?',
        description:
          'Each score is percent of your own recent peak in that category — not a shared scale across categories.',
        archetypeId: ARCHETYPE_ID,
      }),
    [currentForm]
  )

  const readinessModel = useMemo<VisualizationModel>(
    () =>
      buildReadinessSnapshot(readiness, {
        id: 'aim-readiness',
        title: 'Readiness',
        question: 'Am I ready to perform?',
        archetypeId: ARCHETYPE_ID,
      }),
    [readiness]
  )

  const weakness = useMemo<VisualizationModel>(() => {
    const snapshot = buildWeaknessSnapshotFromPrescription(
      prescription ?? { prescribedRecommendations: [], sessionSequence: [] },
      {
        id: 'aim-weakness-snapshot',
        title: 'Weakness Snapshot',
        question: 'What should I train next, and why?',
        archetypeId: ARCHETYPE_ID,
      }
    )
    return (
      withOverviewPresentation(snapshot, {
        description:
          'Prioritized from current form, readiness, and recent performance — do this next.',
      }) ?? snapshot
    )
  }, [prescription])

  const calendar = useMemo<VisualizationModel>(
    () =>
      buildConsistencyCalendar(
        logs.map((log) => log.date),
        {
          id: 'aim-consistency-calendar',
          title: 'Recent Progress',
          question: 'How often have I trained recently?',
          referenceDate,
          archetypeId: ARCHETYPE_ID,
        }
      ),
    [logs, referenceDate]
  )

  return (
    <div style={{ display: 'grid', gap: 4 }}>
      <OverviewNarrativeSection id="current-state" first dense>
        <VisualizationGrid minColWidth={260} style={{ gap: 12 }}>
          <VisualizationRenderer model={currentHealth} loading={loading} compact explain />
          <VisualizationRenderer
            model={readinessModel}
            loading={loading}
            compact
            explain
            evidenceExtras={{
              appendSections: [
                {
                  title: 'Training intent',
                  metrics: [
                    {
                      label: 'Selected intent',
                      value: intentAliases?.[intent] ?? intent,
                    },
                  ],
                },
              ],
            }}
          />
        </VisualizationGrid>
      </OverviewNarrativeSection>

      <OverviewNarrativeSection id="why" dense>
        <VisualizationGrid minColWidth={260} style={{ gap: 12 }}>
          <WinConcernCard
            loading={loading}
            compact
            title="Daily Summary"
            question="What signals explain today's state?"
            wins={dailySummary?.todaysWins ?? []}
            concerns={dailySummary?.todaysConcerns ?? []}
            focus={dailySummary?.recommendedFocus}
          />
          <VisualizationRenderer
            model={categoryHealth}
            loading={loading}
            compact
            height={200}
            explain
          />
        </VisualizationGrid>
      </OverviewNarrativeSection>

      <OverviewNarrativeSection id="performance" dense>
        <div style={{ display: 'grid', gap: 8 }}>
          {timelineCategories.length > 1 && timelineCategory != null && (
            <div style={{ display: 'grid', gap: 4 }}>
              <div
                role="group"
                aria-label="Performance timeline focus"
                style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}
              >
                <span
                  style={{
                    fontSize: 12,
                    color: 'var(--muted-foreground)',
                    fontWeight: 600,
                  }}
                >
                  Timeline focus
                </span>
                {timelineCategories.map((entry) => {
                  const selected = entry.category === timelineCategory
                  return (
                    <button
                      key={entry.category}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setTimelineCategory(entry.category)}
                      style={{
                        padding: '4px 10px',
                        borderRadius: 8,
                        border: selected
                          ? '2px solid var(--accent)'
                          : '1px solid var(--border)',
                        background: selected ? 'var(--surface)' : 'transparent',
                        color: 'var(--foreground)',
                        cursor: 'pointer',
                        fontWeight: selected ? 700 : 500,
                        fontSize: 12,
                      }}
                    >
                      {entry.label}
                    </button>
                  )
                })}
              </div>
              <p
                style={{
                  margin: 0,
                  fontSize: 11,
                  color: 'var(--muted-foreground)',
                  lineHeight: 1.35,
                }}
              >
                Metric trend for one scenario category — pairs with training days beside it.
              </p>
            </div>
          )}
          <VisualizationGrid minColWidth={280} gap={10}>
            <VisualizationRenderer
              model={timeline}
              loading={loading}
              compact
              fullWidth
              height={210}
              explain
            />
            <VisualizationRenderer
              model={calendar}
              loading={loading}
              compact
              height={210}
              explain
            />
          </VisualizationGrid>
        </div>
      </OverviewNarrativeSection>

      <OverviewNarrativeSection id="long-term-development" dense>
        <VisualizationRenderer
          model={skillProfile}
          loading={loading}
          compact
          height={200}
          fullWidth
          explain
        />
      </OverviewNarrativeSection>

      <OverviewNarrativeSection id="coaching" dense>
        <div style={{ display: 'grid', gap: 8 }}>
          {supportedIntents.length > 1 && (
            <IntentSelector
              intents={supportedIntents}
              active={intent}
              aliases={intentAliases}
              onChange={onIntentChange}
              compact
              hint="Intent shapes volume and scenario preference for the recommendations below."
            />
          )}
          <VisualizationRenderer model={weakness} loading={loading} compact fullWidth explain />
        </div>
      </OverviewNarrativeSection>
    </div>
  )
}
