'use client'

import { useMemo } from 'react'

import type { TrainingIntent } from '@/lib/training-intent'
import { ARCHETYPE_PRESENTATION } from '@/lib/presentation/archetype-presentation'
import { buildWaterIntakeAnalytics, type WaterIntakeEntry } from '@/lib/water-intake'
import { waterIntakeVisualizationProvider } from '@/lib/visualization'

import { ChartCard } from '../ChartCard'
import { chartTheme } from '../theme'
import { VisualizationRenderer } from '../VisualizationRenderer'
import { IntentSelector } from './IntentSelector'
import { OverviewNarrativeSection } from './OverviewNarrativeSection'
import { VisualizationGrid } from './VisualizationGrid'
import { withOverviewPresentation } from './model-helpers'

export interface WaterVisualSummaryProps {
  loading: boolean
  analytics: ReturnType<typeof buildWaterIntakeAnalytics>
  entries: WaterIntakeEntry[]
  referenceDate?: string
  intent: TrainingIntent
  supportedIntents: readonly TrainingIntent[]
  intentAliases?: Partial<Record<TrainingIntent, string>>
  onIntentChange: (intent: TrainingIntent) => void
}

/** Overview visual layer for water-intake habits — shared narrative IA, hydration widgets. */
export function WaterVisualSummary({
  loading,
  analytics,
  entries,
  referenceDate,
  intent,
  supportedIntents,
  intentAliases,
  onIntentChange,
}: WaterVisualSummaryProps) {
  const models = useMemo(
    () => waterIntakeVisualizationProvider.build({ analytics, entries, referenceDate }).models,
    [analytics, entries, referenceDate]
  )
  const copy = ARCHETYPE_PRESENTATION.water_intake

  const byId = useMemo(() => {
    const map = new Map(models.map((model) => [model.id, model]))
    return map
  }, [models])

  const snapshot = byId.get('water-performance-snapshot')
  const dailyTrend = withOverviewPresentation(byId.get('water-daily-trend'), {
    title: 'Daily Intake',
    question: 'How has my daily intake trended recently?',
  })
  const distribution = withOverviewPresentation(byId.get('water-daily-distribution'), {
    title: 'Daily Intake Spread',
    question: 'How variable are my recent daily totals?',
  })
  const calendar = withOverviewPresentation(byId.get('water-consistency-calendar'), {
    title: 'Recent Progress',
    question: 'How often have I logged hydration recently?',
  })
  const insights = analytics.coaching.insights.slice(0, 3)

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
          <ChartCard
            title={copy.coachingCardTitle}
            question={copy.coachingCardQuestion}
            compact
          >
            {loading ? (
              <p style={{ margin: 0, fontSize: 13, color: chartTheme.muted }}>Loading…</p>
            ) : insights.length > 0 ? (
              <ul
                style={{
                  listStyle: 'none',
                  margin: 0,
                  padding: 0,
                  display: 'grid',
                  gap: 6,
                }}
              >
                {insights.map((insight) => (
                  <li
                    key={insight.id}
                    style={{ display: 'flex', gap: 8, fontSize: 13, lineHeight: 1.4 }}
                  >
                    <span
                      aria-hidden
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: chartTheme.accent,
                        marginTop: 5,
                        flexShrink: 0,
                      }}
                    />
                    <span>{insight.message}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p style={{ margin: 0, fontSize: 13, color: chartTheme.muted }}>
                {analytics.coaching.summary}
              </p>
            )}
          </ChartCard>
        </VisualizationGrid>
      </OverviewNarrativeSection>

      <OverviewNarrativeSection id="performance" dense>
        <div style={{ display: 'grid', gap: 8 }}>
          <VisualizationGrid minColWidth={280} gap={10}>
            {dailyTrend && (
              <VisualizationRenderer
                model={dailyTrend}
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
          {distribution && (
            <VisualizationRenderer
              model={distribution}
              loading={loading}
              compact
              height={180}
              explain
            />
          )}
        </div>
      </OverviewNarrativeSection>

      <OverviewNarrativeSection id="coaching" dense>
        <div style={{ display: 'grid', gap: 8 }}>
          <ChartCard
            title="Next Hydration Step"
            question="What should I do next, and why?"
            compact
          >
            {loading ? (
              <p style={{ margin: 0, fontSize: 13, color: chartTheme.muted }}>Loading…</p>
            ) : (
              <WaterNextStep
                primary={insights[0]?.message}
                secondary={insights[1]?.message}
                summary={analytics.coaching.summary}
              />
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
              hint="Intent adjusts how coaching frames hydration urgency."
            />
          ) : null}
        </div>
      </OverviewNarrativeSection>
    </div>
  )
}

/** Presentation-only next-step framing from existing water coaching messages. */
function WaterNextStep({
  primary,
  secondary,
  summary,
}: {
  primary?: string
  secondary?: string
  summary?: string
}) {
  const doThis =
    primary?.trim() || summary?.trim() || 'Log the next glass and keep pace with today’s goal.'
  const whyCandidate = secondary?.trim() || (primary ? summary?.trim() : undefined)
  const why = whyCandidate && whyCandidate !== doThis ? whyCandidate : undefined

  return (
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
          {doThis}
        </p>
      </div>
      {why && (
        <p style={{ margin: 0, fontSize: 12, lineHeight: 1.4, color: chartTheme.muted }}>
          <span style={{ fontWeight: 650, color: chartTheme.foreground }}>Why: </span>
          {why}
        </p>
      )}
    </div>
  )
}
