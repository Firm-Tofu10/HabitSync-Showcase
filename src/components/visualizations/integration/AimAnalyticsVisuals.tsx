'use client'

import { useMemo } from 'react'

import { buildCurrentFormOverviewSummary } from '@/lib/analytics/current-form'
import type { PerformanceRecord } from '@/lib/analytics/current-form'
import type { CoachingPrescriptionPlan } from '@/lib/analytics/coaching-prescription'
import type { CategoryTrendSummary, LogDisplayRecord, SessionRecord } from '@/lib/analytics/types'
import { buildAimSkillFromSessions, type SkillResult } from '@/lib/skill'
import {
  buildCategoryHealthModel,
  buildConsistencyCalendar,
  buildMetricTimeline,
  buildSkillProfile,
  buildTrainingDistribution,
  buildWeaknessSnapshotFromPrescription,
  type VisualizationModel,
} from '@/lib/visualization'

import { VisualizationRenderer } from '../VisualizationRenderer'
import { VisualizationGrid } from './VisualizationGrid'
import { buildCurrentHealthSnapshot, findMetricName, pickPrimaryMetricName } from './model-helpers'

const ARCHETYPE_ID = 'aim_training'

export interface AimAnalyticsVisualsProps {
  loading: boolean
  sessions: SessionRecord[]
  categoryTrendSummaries: CategoryTrendSummary[]
  categoryPerformanceRecords: PerformanceRecord[]
  logs: LogDisplayRecord[]
  referenceDate?: string
  habitSkill?: SkillResult
  habitId?: string
  /** Canonical coaching prescription — preferred Weakness Snapshot source. */
  prescription?: CoachingPrescriptionPlan | null
}

/**
 * Analytics "visual overview" for aim-training habits. Reuses analytics the
 * page already loads (sessions, trend summaries, performance records, logs) and
 * reshapes them into Phase 8 models. Coaching Weakness Snapshot consumes
 * `CoachingResult.prescription` — no parallel recommendation generation.
 */
export function AimAnalyticsVisuals({
  loading,
  sessions,
  categoryTrendSummaries,
  categoryPerformanceRecords,
  logs,
  referenceDate,
  habitSkill,
  habitId = 'local-analytics',
  prescription,
}: AimAnalyticsVisualsProps) {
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

  const timeline = useMemo<VisualizationModel>(
    () =>
      buildMetricTimeline(sessions, {
        id: 'aim-analytics-timeline',
        title: 'Performance Timeline',
        question: 'Am I improving?',
        metricName: pickPrimaryMetricName(sessions),
        archetypeId: ARCHETYPE_ID,
      }),
    [sessions]
  )

  const accuracyTrend = useMemo<VisualizationModel>(
    () =>
      buildMetricTimeline(sessions, {
        id: 'aim-analytics-accuracy',
        title: 'Accuracy Trend',
        question: 'Am I becoming more accurate?',
        metricName: findMetricName(sessions, /accuracy/i),
        archetypeId: ARCHETYPE_ID,
      }),
    [sessions]
  )

  const reactionTrend = useMemo<VisualizationModel>(
    () =>
      buildMetricTimeline(sessions, {
        id: 'aim-analytics-reaction',
        title: 'Reaction Time Trend',
        question: 'Are my reactions getting faster?',
        metricName: findMetricName(sessions, /reaction|react|ttk/i),
        archetypeId: ARCHETYPE_ID,
      }),
    [sessions]
  )

  const currentForm = useMemo(
    () => buildCurrentFormOverviewSummary(categoryPerformanceRecords),
    [categoryPerformanceRecords]
  )

  const skillProfile = useMemo<VisualizationModel>(
    () =>
      buildSkillProfile(resolvedSkill, {
        id: 'aim-analytics-skill-profile',
        title: 'Skill Profile',
        question: 'What am I actually good at?',
        archetypeId: ARCHETYPE_ID,
      }),
    [resolvedSkill]
  )

  const categoryHealth = useMemo<VisualizationModel>(
    () =>
      buildCategoryHealthModel(currentForm, {
        id: 'aim-analytics-category-health',
        title: 'Current Form by Category',
        question: 'How am I performing in each category versus my recent best?',
        archetypeId: ARCHETYPE_ID,
      }),
    [currentForm]
  )

  const performanceSnapshot = useMemo<VisualizationModel>(
    () =>
      buildCurrentHealthSnapshot(currentForm, {
        id: 'aim-analytics-performance-snapshot',
        title: 'Performance Snapshot',
        question: 'How am I performing right now?',
        archetypeId: ARCHETYPE_ID,
      }),
    [currentForm]
  )

  const distribution = useMemo<VisualizationModel>(
    () =>
      buildTrainingDistribution(categoryTrendSummaries, {
        id: 'aim-analytics-distribution',
        title: 'Training Distribution',
        question: 'Where am I spending practice time?',
        archetypeId: ARCHETYPE_ID,
      }),
    [categoryTrendSummaries]
  )

  const calendar = useMemo<VisualizationModel>(
    () =>
      buildConsistencyCalendar(
        logs.map((log) => log.date),
        {
          id: 'aim-analytics-calendar',
          title: 'Consistency Calendar',
          question: 'Am I building the habit?',
          referenceDate,
          archetypeId: ARCHETYPE_ID,
        }
      ),
    [logs, referenceDate]
  )

  const weakness = useMemo<VisualizationModel>(() => {
    return buildWeaknessSnapshotFromPrescription(prescription ?? { prescribedRecommendations: [], sessionSequence: [] }, {
      id: 'aim-analytics-weakness',
      title: 'Weakness Snapshot',
      question: 'What should I train today?',
      archetypeId: ARCHETYPE_ID,
    })
  }, [prescription])

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <VisualizationRenderer model={timeline} loading={loading} fullWidth explain />
      <VisualizationGrid>
        <VisualizationRenderer model={skillProfile} loading={loading} explain />
        <VisualizationRenderer model={accuracyTrend} loading={loading} explain />
        <VisualizationRenderer model={reactionTrend} loading={loading} explain />
        <VisualizationRenderer model={performanceSnapshot} loading={loading} explain />
        <VisualizationRenderer model={categoryHealth} loading={loading} explain />
        <VisualizationRenderer model={distribution} loading={loading} explain />
        <VisualizationRenderer model={calendar} loading={loading} explain />
      </VisualizationGrid>

      <VisualizationRenderer model={weakness} loading={loading} fullWidth explain />
    </div>
  )
}
