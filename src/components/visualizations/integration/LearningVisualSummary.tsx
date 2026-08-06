'use client'

import { useMemo } from 'react'

import { buildLearningAnalytics, type StudySessionEntry } from '@/lib/learning'
import type { TrainingIntent } from '@/lib/training-intent'
import { ARCHETYPE_PRESENTATION } from '@/lib/presentation/archetype-presentation'
import { learningVisualizationProvider } from '@/lib/visualization'

import { ChartCard } from '../ChartCard'
import { chartTheme } from '../theme'
import { VisualizationRenderer } from '../VisualizationRenderer'
import { IntentSelector } from './IntentSelector'
import { OverviewNarrativeSection } from './OverviewNarrativeSection'
import { VisualizationGrid } from './VisualizationGrid'
import { WinConcernCard } from './WinConcernCard'
import { withOverviewPresentation } from './model-helpers'

export interface LearningVisualSummaryProps {
  loading: boolean
  analytics: ReturnType<typeof buildLearningAnalytics>
  sessions: StudySessionEntry[]
  referenceDate?: string
  intent: TrainingIntent
  supportedIntents: readonly TrainingIntent[]
  intentAliases?: Partial<Record<TrainingIntent, string>>
  onIntentChange: (intent: TrainingIntent) => void
}

/** Overview visual layer for learning habits — shared narrative IA, learning widgets. */
export function LearningVisualSummary({
  loading,
  analytics,
  sessions,
  referenceDate,
  intent,
  supportedIntents,
  intentAliases,
  onIntentChange,
}: LearningVisualSummaryProps) {
  const models = useMemo(
    () => learningVisualizationProvider.build({ analytics, sessions, referenceDate }).models,
    [analytics, sessions, referenceDate]
  )
  const copy = ARCHETYPE_PRESENTATION.learning

  const byId = useMemo(() => {
    const map = new Map(models.map((model) => [model.id, model]))
    return map
  }, [models])

  const snapshot = byId.get('learning-performance-snapshot')
  const minutesTrend = withOverviewPresentation(byId.get('learning-minutes-trend'), {
    title: 'Study Minutes',
    question: 'How have my study minutes trended recently?',
  })
  const sessionLength = withOverviewPresentation(byId.get('learning-session-length'), {
    question: 'How long are my recent study blocks?',
  })
  const topicFocus = withOverviewPresentation(byId.get('learning-topic-distribution'), {
    title: 'Topic Focus',
    question: 'What am I building expertise in?',
    description: 'Where study volume accumulates over time — your long-term focus areas.',
  })
  const calendar = withOverviewPresentation(byId.get('learning-consistency-calendar'), {
    title: 'Recent Progress',
    question: 'How often have I studied recently?',
  })

  return (
    <div style={{ display: 'grid', gap: 4 }}>
      <OverviewNarrativeSection id="current-state" first dense>
        <VisualizationGrid minColWidth={260} gap={12}>
          {snapshot && (
            <VisualizationRenderer model={snapshot} loading={loading} compact explain />
          )}
        </VisualizationGrid>
      </OverviewNarrativeSection>

      <OverviewNarrativeSection id="why" dense>
        <VisualizationGrid minColWidth={260} gap={12}>
          <WinConcernCard
            loading={loading}
            compact
            wins={analytics.coaching.wins}
            concerns={analytics.coaching.concerns}
            focus={analytics.coaching.suggestedFocus}
            title={copy.winConcernTitle}
            question={copy.winConcernQuestion}
            emptyWins={copy.winConcernEmptyWins}
            emptyConcerns={copy.winConcernEmptyConcerns}
          />
        </VisualizationGrid>
      </OverviewNarrativeSection>

      <OverviewNarrativeSection id="performance" dense>
        <div style={{ display: 'grid', gap: 8 }}>
          <VisualizationGrid minColWidth={280} gap={10}>
            {minutesTrend && (
              <VisualizationRenderer
                model={minutesTrend}
                loading={loading}
                compact
                height={200}
                explain
              />
            )}
            {calendar && (
              <VisualizationRenderer
                model={calendar}
                loading={loading}
                compact
                height={200}
                explain
              />
            )}
          </VisualizationGrid>
          {sessionLength && (
            <VisualizationRenderer
              model={sessionLength}
              loading={loading}
              compact
              height={180}
              explain
            />
          )}
        </div>
      </OverviewNarrativeSection>

      {topicFocus && (
        <OverviewNarrativeSection id="long-term-development" dense>
          <VisualizationRenderer
            model={topicFocus}
            loading={loading}
            compact
            fullWidth
            height={200}
            explain
          />
        </OverviewNarrativeSection>
      )}

      <OverviewNarrativeSection id="coaching" dense>
        <div style={{ display: 'grid', gap: 8 }}>
          <ChartCard
            title="Next Focus"
            question="What should I do next, and why?"
            compact
          >
            {loading ? (
              <p style={{ margin: 0, fontSize: 13, color: chartTheme.muted }}>Loading…</p>
            ) : (
              <div style={{ display: 'grid', gap: 6 }}>
                <div>
                  <div
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      letterSpacing: 0.04,
                      textTransform: 'uppercase',
                      color: chartTheme.muted,
                    }}
                  >
                    Do this
                  </div>
                  <p style={{ margin: '2px 0 0', fontSize: 14, fontWeight: 650, lineHeight: 1.35 }}>
                    {analytics.coaching.suggestedFocus?.trim() ||
                      'Keep a steady study block and revisit the concerns above.'}
                  </p>
                </div>
                {analytics.coaching.concerns[0] && (
                  <p style={{ margin: 0, fontSize: 12, lineHeight: 1.4, color: chartTheme.muted }}>
                    <span style={{ fontWeight: 650, color: chartTheme.foreground }}>Why: </span>
                    {analytics.coaching.concerns[0]}
                  </p>
                )}
              </div>
            )}
          </ChartCard>
          {supportedIntents.length > 1 ? (
            <IntentSelector
              intents={supportedIntents}
              active={intent}
              aliases={intentAliases}
              onChange={onIntentChange}
              label={copy.intentSelectorLabel}
              compact
              hint="Intent adjusts how aggressively coaching prioritizes volume."
            />
          ) : null}
        </div>
      </OverviewNarrativeSection>
    </div>
  )
}
