'use client'

import { memo } from 'react'

import type { TimelineSeries } from '@/lib/visualization'

import { ChartEmpty, ChartLoading, chartStateFor, formatNumber } from './chart-shared'
import { chartTheme, colorForCategory } from './theme'
import type { VisualizationDisplayProps } from './types'

export interface TimelineProps extends VisualizationDisplayProps {
  model: TimelineSeries
}

function TimelineComponent({ model, loading, compact, ...rest }: TimelineProps) {
  const state = chartStateFor({ loading }, model.empty === true || model.events.length === 0)

  if (state === 'loading') {
    return <ChartLoading height={compact ? 120 : 200} compact={compact} />
  }
  if (state === 'empty') {
    return <ChartEmpty height={compact ? 120 : 200} compact={compact} message="No events yet" />
  }

  return (
    <ol
      aria-label={`${model.title}: ${model.events.length} events`}
      style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 0, ...rest.style }}
    >
      {model.events.map((event, index) => {
        const color = colorForCategory(event.categoryId, index)
        return (
          <li
            key={`${event.date}-${index}`}
            style={{ display: 'grid', gridTemplateColumns: '18px 1fr', gap: 10 }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <span
                aria-hidden
                style={{ width: 10, height: 10, borderRadius: '50%', background: color, marginTop: 4 }}
              />
              {index < model.events.length - 1 && (
                <span aria-hidden style={{ flex: 1, width: 2, background: chartTheme.border, marginTop: 2 }} />
              )}
            </div>
            <div style={{ paddingBottom: compact ? 10 : 14 }}>
              <div style={{ fontSize: 11, color: chartTheme.muted }}>{event.date}</div>
              <div style={{ fontSize: 13, fontWeight: 600 }}>{event.label}</div>
              {typeof event.value === 'number' && (
                <div style={{ fontSize: 12, color: chartTheme.muted }}>{formatNumber(event.value)}</div>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

export const Timeline = memo(TimelineComponent)
