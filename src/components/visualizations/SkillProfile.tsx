'use client'

import { memo, useMemo } from 'react'
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart as RRadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts'

import type { SkillProfileEntry, SkillProfileModel } from '@/lib/visualization'

import { ChartEmpty, ChartFrame, ChartLoading, ChartTooltip, chartStateFor } from './chart-shared'
import { ConfidenceIndicator } from './evidence'
import { chartTheme, trendColor, trendGlyph } from './theme'
import type { VisualizationDisplayProps } from './types'

export interface SkillProfileProps extends VisualizationDisplayProps {
  model: SkillProfileModel
}

const BALANCE_LABEL: Record<string, string> = {
  balanced: 'Balanced skillset',
  specialized: 'Specialized skillset',
  mixed: 'Mixed skillset',
}

type CapabilityRole = 'strongest' | 'developing' | 'weakest'

const ROLE_LABEL: Record<CapabilityRole, string> = {
  strongest: 'Strongest',
  developing: 'Developing',
  weakest: 'Weakest',
}

/**
 * Presentation-only roles from existing entry scores/trends.
 * Does not invent skill ratings — only ranks already-computed values for scanability.
 */
function resolveCapabilityRoles(
  entries: SkillProfileEntry[]
): {
  strongest: SkillProfileEntry | null
  weakest: SkillProfileEntry | null
  developing: SkillProfileEntry | null
  roleById: Map<string, CapabilityRole>
} {
  const scored = entries.filter(
    (entry): entry is SkillProfileEntry & { score: number } =>
      typeof entry.score === 'number' && Number.isFinite(entry.score)
  )

  const strongest =
    scored.length > 0
      ? scored.reduce((best, entry) => (entry.score > best.score ? entry : best))
      : null
  const weakest =
    scored.length > 1
      ? scored.reduce((worst, entry) => (entry.score < worst.score ? entry : worst))
      : null

  const developingCandidates = entries.filter(
    (entry) =>
      entry.trend === 'up' &&
      entry.categoryId !== strongest?.categoryId &&
      entry.categoryId !== weakest?.categoryId
  )
  const developing =
    developingCandidates[0] ??
    (entries.find(
      (entry) => entry.trend === 'up' && entry.categoryId !== strongest?.categoryId
    ) ??
      null)

  const roleById = new Map<string, CapabilityRole>()
  if (strongest) roleById.set(strongest.categoryId, 'strongest')
  if (weakest && weakest.categoryId !== strongest?.categoryId) {
    roleById.set(weakest.categoryId, 'weakest')
  }
  if (
    developing &&
    !roleById.has(developing.categoryId)
  ) {
    roleById.set(developing.categoryId, 'developing')
  }

  return { strongest, weakest, developing, roleById }
}

function sortForScan(entries: SkillProfileEntry[]): SkillProfileEntry[] {
  return [...entries].sort((left, right) => {
    const leftScore = left.score ?? -1
    const rightScore = right.score ?? -1
    return rightScore - leftScore
  })
}

/**
 * SkillProfile — long-term strengths across categories.
 *
 * Radar + list are one capability view: shape at a glance, ranked details beside.
 * Compact (Overview) emphasizes strongest / developing / weakest from existing outputs.
 */
function SkillProfileComponent({ model, loading, compact, height, ...rest }: SkillProfileProps) {
  const rows = useMemo(
    () =>
      model.entries.map((entry) => ({
        subject: entry.label,
        value: entry.score === null ? 0 : Math.max(0, Math.min(100, entry.score)),
      })),
    [model]
  )

  const roles = useMemo(() => resolveCapabilityRoles(model.entries), [model.entries])
  const listEntries = useMemo(
    () => (compact ? sortForScan(model.entries) : model.entries),
    [compact, model.entries]
  )

  const state = chartStateFor({ loading }, model.empty === true || model.entries.length === 0)

  if (state === 'loading') {
    return <ChartLoading height={height} compact={compact} />
  }
  if (state === 'empty') {
    return (
      <ChartEmpty
        height={height}
        compact={compact}
        message="No skill data yet"
        hint="Skill Profile builds up as categories accumulate sessions."
      />
    )
  }

  const showRadar = rows.length >= 3
  const balanceLabel = model.balance ? BALANCE_LABEL[model.balance] : undefined
  const ariaLabel = `${model.title}: durable skill across ${model.entries.length} categories`
  const radarHeight = height ?? (compact ? 200 : 240)

  const capabilitySummary = compact ? (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
        gap: 6,
      }}
    >
      {(
        [
          ['strongest', roles.strongest],
          ['developing', roles.developing],
          ['weakest', roles.weakest],
        ] as const
      ).map(([role, entry]) => (
        <div
          key={role}
          style={{
            padding: '6px 8px',
            borderRadius: 8,
            border: `1px solid ${chartTheme.border}`,
            background: chartTheme.surfaceMuted,
            minWidth: 0,
          }}
        >
          <div
            style={{
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: 0.04,
              textTransform: 'uppercase',
              color: chartTheme.muted,
            }}
          >
            {ROLE_LABEL[role]}
          </div>
          <div
            style={{
              marginTop: 2,
              fontSize: 13,
              fontWeight: 650,
              lineHeight: 1.25,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {entry?.label ?? '—'}
          </div>
          <div style={{ marginTop: 1, fontSize: 11, color: chartTheme.muted }}>
            {entry && entry.score !== null ? `${Math.round(entry.score)}% durable` : 'Building'}
          </div>
        </div>
      ))}
    </div>
  ) : null

  const entryList = (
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
      {listEntries.map((entry) => {
        const role = roles.roleById.get(entry.categoryId)
        const emphasized = role === 'strongest' || role === 'weakest'
        return (
          <li
            key={entry.categoryId}
            style={{
              display: compact ? 'grid' : 'flex',
              gridTemplateColumns: compact ? '1fr auto' : undefined,
              alignItems: 'center',
              gap: compact ? '2px 8px' : 10,
              padding: '6px 8px',
              border: `1px solid ${
                role === 'strongest'
                  ? 'color-mix(in srgb, var(--success-border) 55%, var(--border))'
                  : role === 'weakest'
                    ? 'color-mix(in srgb, var(--warning-foreground) 45%, var(--border))'
                    : chartTheme.border
              }`,
              borderRadius: 8,
              background: emphasized ? chartTheme.surface : chartTheme.surfaceMuted,
            }}
          >
            <div style={{ minWidth: 0, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 650 }}>{entry.label}</span>
              {compact && role && (
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: 0.03,
                    color:
                      role === 'strongest'
                        ? 'var(--success-border)'
                        : role === 'weakest'
                          ? 'var(--warning-foreground)'
                          : chartTheme.muted,
                  }}
                >
                  {ROLE_LABEL[role]}
                </span>
              )}
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: compact ? 6 : 10,
                justifySelf: 'end',
              }}
            >
              <span style={{ fontWeight: 650, fontVariantNumeric: 'tabular-nums' }}>
                {entry.score === null ? '—' : `${Math.round(entry.score)}%`}
              </span>
              <span
                title={`Trend: ${entry.trend ?? 'unknown'}`}
                style={{
                  color: trendColor(entry.trend),
                  fontWeight: 700,
                  width: 14,
                  textAlign: 'center',
                }}
              >
                {trendGlyph(entry.trend)}
              </span>
              <ConfidenceIndicator confidence={entry.confidence} showLabel={false} />
            </div>
            {compact && (
              <span
                style={{
                  gridColumn: '1 / -1',
                  fontSize: 11,
                  color: chartTheme.muted,
                  lineHeight: 1.3,
                }}
              >
                {role === 'strongest'
                  ? 'Your clearest long-term strength'
                  : role === 'developing'
                    ? 'Improving over your history'
                    : role === 'weakest'
                      ? 'Largest long-term gap'
                      : 'Durable ability estimate'}
              </span>
            )}
          </li>
        )
      })}
    </ul>
  )

  const radar = showRadar ? (
    <ChartFrame ariaLabel={ariaLabel} height={radarHeight} compact={compact}>
      <ResponsiveContainer width="100%" height="100%">
        <RRadarChart data={rows} outerRadius={compact ? '78%' : '72%'}>
          <PolarGrid stroke={chartTheme.grid} />
          <PolarAngleAxis
            dataKey="subject"
            tick={{ fill: chartTheme.muted, fontSize: compact ? 10 : 11 }}
          />
          <PolarRadiusAxis
            angle={90}
            domain={[0, 100]}
            tick={compact ? false : { fill: chartTheme.muted, fontSize: 10 }}
            stroke={chartTheme.border}
            axisLine={!compact}
          />
          <Radar
            dataKey="value"
            name="Skill"
            stroke={chartTheme.accent}
            fill={chartTheme.accent}
            fillOpacity={0.25}
            isAnimationActive={false}
          />
          <Tooltip content={<ChartTooltip unit="%" />} />
        </RRadarChart>
      </ResponsiveContainer>
    </ChartFrame>
  ) : null

  return (
    <div style={{ display: 'grid', gap: compact ? 8 : 12, ...rest.style }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <span
          title="Analytics Engine V2 preview — an early skill estimate, not a tuned rating."
          style={{
            fontSize: 10,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: 0.5,
            color: chartTheme.warning,
            border: `1px solid ${chartTheme.warning}`,
            borderRadius: 999,
            padding: '1px 7px',
          }}
        >
          Preview · V2
        </span>
        {balanceLabel && (
          <span style={{ fontSize: compact ? 11 : 12, color: chartTheme.muted }}>
            {balanceLabel}
          </span>
        )}
      </div>

      {compact ? (
        <p style={{ margin: 0, fontSize: 12, color: chartTheme.muted, lineHeight: 1.35 }}>
          Long-term capability by category — what you are becoming durable at, not today’s form.
        </p>
      ) : (
        <p style={{ margin: 0, fontSize: 12, color: chartTheme.muted, lineHeight: 1.4 }}>
          Estimated long-term ability, blending your weighted history (75%) with recent form (25%),
          then scaled down for categories with little data.
        </p>
      )}

      {capabilitySummary}

      {compact && showRadar ? (
        <div
          style={{
            display: 'grid',
            gap: 10,
            gridTemplateColumns: 'minmax(160px, 0.95fr) minmax(180px, 1.05fr)',
            alignItems: 'stretch',
            padding: 8,
            border: `1px solid ${chartTheme.border}`,
            borderRadius: 10,
            background: chartTheme.surface,
          }}
        >
          {radar}
          <div style={{ display: 'grid', gap: 6, alignContent: 'start', minWidth: 0 }}>
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: 0.04,
                color: chartTheme.muted,
              }}
            >
              Categories by durable skill
            </span>
            {entryList}
          </div>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gap: compact ? 10 : 12,
            gridTemplateColumns: compact && showRadar ? 'minmax(180px, 0.9fr) minmax(200px, 1.1fr)' : '1fr',
            alignItems: 'start',
          }}
        >
          {radar}
          {entryList}
        </div>
      )}
    </div>
  )
}

export const SkillProfile = memo(SkillProfileComponent)
