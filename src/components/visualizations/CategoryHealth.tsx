'use client'

import { memo } from 'react'

import type { CategoryHealthModel } from '@/lib/visualization'

import { ChartEmpty, ChartLoading, chartStateFor } from './chart-shared'
import { RadarChart } from './RadarChart'
import { chartTheme, trendColor, trendGlyph } from './theme'
import type { VisualizationDisplayProps } from './types'

export interface CategoryHealthProps extends VisualizationDisplayProps {
  model: CategoryHealthModel
}

/**
 * Presentation helper: turn form-status labels into relative-to-recent-peak
 * captions. Does not change scores or classification — display wording only.
 */
function relativeCaption(status: string, score: number | null): string {
  const normalized = status.trim().toLowerCase()
  switch (normalized) {
    case 'peak':
    case 'near peak':
      return 'Near recent best'
    case 'strong':
    case 'above baseline':
      return 'Strong vs recent trend'
    case 'expected':
    case 'stable':
    case 'steady':
      return 'Around your recent normal'
    case 'off pace':
    case 'recovering':
      return 'Recovering toward recent best'
    case 'underperforming':
    case 'below baseline':
      return 'Below recent performance'
    default:
      break
  }

  if (score === null) {
    return status || 'Building recent baseline'
  }
  if (score >= 95) return 'Near recent best'
  if (score >= 85) return 'Close to recent best'
  if (score >= 70) return 'Recovering toward recent best'
  return 'Below recent performance'
}

function scoreLine(score: number | null): string {
  if (score === null) {
    return 'Recent peak not established yet'
  }
  return `${Math.round(score)}% of your recent peak`
}

// Reflects current-form status labels, not training prescription.
// "What to train" is owned by the Weakness Snapshot.
function CategoryHealthComponent({ model, loading, compact, height, ...rest }: CategoryHealthProps) {
  const state = chartStateFor({ loading }, model.empty === true || model.entries.length === 0)

  if (state === 'loading') {
    return <ChartLoading height={height} compact={compact} />
  }
  if (state === 'empty') {
    return <ChartEmpty height={height} compact={compact} message="No category data yet" />
  }

  const showRadar = model.entries.length >= 3

  return (
    <div
      style={{
        display: 'grid',
        gap: compact ? 8 : 12,
        gridTemplateColumns:
          compact && showRadar ? 'minmax(160px, 0.85fr) minmax(180px, 1.15fr)' : '1fr',
        alignItems: 'start',
        ...rest.style,
      }}
    >
      {showRadar && <RadarChart model={model} compact={compact} height={height} />}

      <div style={{ display: 'grid', gap: compact ? 6 : 8, alignContent: 'start' }}>
        <p
          style={{
            margin: 0,
            fontSize: compact ? 11 : 12,
            lineHeight: 1.35,
            color: chartTheme.muted,
          }}
        >
          Compared with your own recent best in each category.
        </p>

        <ul
          style={{
            listStyle: 'none',
            margin: 0,
            padding: 0,
            display: 'grid',
            gap: compact ? 4 : 6,
            fontSize: compact ? 12 : 13,
            alignContent: 'start',
          }}
        >
          {model.entries.map((entry) => {
            const caption = relativeCaption(entry.status, entry.score)
            return (
              <li
                key={entry.categoryId}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr auto',
                  gap: compact ? '2px 8px' : '3px 10px',
                  alignItems: 'center',
                  padding: compact ? '6px 8px' : '8px 10px',
                  border: `1px solid ${chartTheme.border}`,
                  borderRadius: 8,
                  background: chartTheme.surfaceMuted,
                }}
              >
                <span style={{ minWidth: 0, fontWeight: 650 }}>{entry.label}</span>
                <span
                  title={`Trend: ${entry.trend}`}
                  style={{
                    color: trendColor(entry.trend),
                    fontWeight: 700,
                    width: 14,
                    textAlign: 'center',
                    justifySelf: 'end',
                  }}
                >
                  {trendGlyph(entry.trend)}
                </span>
                <span
                  style={{
                    gridColumn: '1 / -1',
                    fontSize: compact ? 12 : 13,
                    fontWeight: 600,
                    lineHeight: 1.25,
                  }}
                >
                  {scoreLine(entry.score)}
                </span>
                <span
                  style={{
                    gridColumn: '1 / -1',
                    fontSize: compact ? 11 : 12,
                    lineHeight: 1.3,
                    color:
                      entry.severity === 'high'
                        ? 'var(--error-foreground)'
                        : entry.severity === 'medium'
                          ? 'var(--warning-foreground)'
                          : chartTheme.muted,
                    fontWeight: entry.severity === 'high' || entry.severity === 'medium' ? 600 : 500,
                  }}
                >
                  {caption}
                </span>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

export const CategoryHealth = memo(CategoryHealthComponent)
