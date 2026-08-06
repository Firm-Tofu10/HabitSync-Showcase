'use client'

import { useMemo, useState } from 'react'

import { ContentPanel } from '@/components/layout/ContentPanel'
import { PresentationEmptyState, PresentationLoadingState } from '@/lib/presentation/presentation-states'
import type { RecentActivityDateGroup, RecentActivityItem } from '@/lib/presentation/recent-activity-timeline'
import { formatActivityTimelineLabel, groupRecentActivityByDate } from '@/lib/presentation/recent-activity-timeline'
import { PRESENTATION_TERMINOLOGY } from '@/lib/presentation/terminology'

function formatSourceChipLabel(label: string, count: number): string {
  return count > 1 ? `${label} ×${count}` : label
}

export function RecentActivityTimeline({
  items,
  groups,
  loading = false,
  currentHabitDay,
  description = 'Latest logs for quick verification.',
  onDeleteLog,
  deletingLogId = null,
}: {
  items?: RecentActivityItem[]
  /** Pre-grouped rows — used for equivalent-habit presentation. */
  groups?: RecentActivityDateGroup[]
  loading?: boolean
  /** Current habit day for relative Today/Yesterday labels. */
  currentHabitDay?: string
  description?: string
  /** Authoritative delete handler — receives log id after user confirms in the hook. */
  onDeleteLog?: (logId: string) => void | Promise<void>
  deletingLogId?: string | null
}) {
  const [openMenuLogId, setOpenMenuLogId] = useState<string | null>(null)

  const resolvedGroups = useMemo(() => {
    if (groups) {
      return groups.map((group) => ({
        ...group,
        label: formatActivityTimelineLabel(group.dateKey, currentHabitDay),
      }))
    }

    return groupRecentActivityByDate(items ?? [], currentHabitDay)
  }, [groups, items, currentHabitDay])

  const isEmpty = resolvedGroups.length === 0

  return (
    <ContentPanel title={PRESENTATION_TERMINOLOGY.recentActivity} description={description}>
      {loading ? (
        <PresentationLoadingState />
      ) : isEmpty ? (
        <PresentationEmptyState message={PRESENTATION_TERMINOLOGY.noRecentActivity} />
      ) : (
        <div style={{ display: 'grid', gap: 14 }}>
          {resolvedGroups.map((group) => (
            <div key={group.dateKey}>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                  color: 'var(--muted-foreground)',
                  marginBottom: 8,
                }}
              >
                {group.label}
              </div>
              {group.sourceChips && group.sourceChips.length > 0 && group.items.length === 0 ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {group.sourceChips.map((chip) => (
                    <span
                      key={`${group.dateKey}-${chip.habitId}`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        padding: '4px 10px',
                        borderRadius: 999,
                        border: '1px solid var(--border)',
                        background: 'color-mix(in srgb, var(--muted) 40%, transparent)',
                        fontSize: 13,
                        fontWeight: 600,
                        color: 'var(--foreground)',
                      }}
                    >
                      {formatSourceChipLabel(chip.label, chip.count)}
                    </span>
                  ))}
                </div>
              ) : (
                <ul
                  style={{
                    margin: 0,
                    padding: 0,
                    listStyle: 'none',
                    display: 'grid',
                    gap: 8,
                  }}
                >
                  {group.items.map((item, index) => {
                    const menuOpen = item.logId != null && openMenuLogId === item.logId
                    const isDeleting = item.logId != null && deletingLogId === item.logId

                    return (
                      <li
                        key={`${item.logId ?? 'row'}-${item.date}-${item.detail ?? item.label}-${item.badge ?? ''}-${index}`}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: 12,
                          fontSize: 14,
                          borderBottom: '1px solid var(--border)',
                          paddingBottom: 8,
                          opacity: isDeleting ? 0.55 : 1,
                        }}
                      >
                        <span style={{ color: 'var(--foreground)', flex: 1 }}>
                          {item.detail ?? 'Logged'}
                        </span>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            flexShrink: 0,
                            position: 'relative',
                          }}
                        >
                          {item.badge ? (
                            <span
                              style={{
                                fontSize: 11,
                                fontWeight: 600,
                                letterSpacing: '0.02em',
                                textTransform: 'uppercase',
                                color: 'var(--muted-foreground)',
                                fontStyle:
                                  item.badge.toLowerCase() === 'estimated' ? 'italic' : 'normal',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {item.badge}
                            </span>
                          ) : null}
                          {item.logId && onDeleteLog ? (
                            <div style={{ position: 'relative' }}>
                              <button
                                type="button"
                                aria-label="Log actions"
                                aria-haspopup="menu"
                                aria-expanded={menuOpen}
                                disabled={isDeleting}
                                onClick={() =>
                                  setOpenMenuLogId((current) =>
                                    current === item.logId ? null : item.logId ?? null
                                  )
                                }
                                style={{
                                  border: '1px solid var(--border)',
                                  background: 'var(--surface-muted)',
                                  color: 'var(--muted-foreground)',
                                  borderRadius: 6,
                                  width: 28,
                                  height: 28,
                                  cursor: isDeleting ? 'wait' : 'pointer',
                                  fontSize: 16,
                                  lineHeight: 1,
                                  padding: 0,
                                }}
                              >
                                ⋮
                              </button>
                              {menuOpen ? (
                                <div
                                  role="menu"
                                  style={{
                                    position: 'absolute',
                                    right: 0,
                                    top: 'calc(100% + 4px)',
                                    zIndex: 20,
                                    minWidth: 132,
                                    border: '1px solid var(--border)',
                                    borderRadius: 8,
                                    background: 'var(--surface)',
                                    boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
                                    padding: 4,
                                  }}
                                >
                                  <button
                                    type="button"
                                    role="menuitem"
                                    disabled={isDeleting}
                                    onClick={() => {
                                      setOpenMenuLogId(null)
                                      void onDeleteLog(item.logId!)
                                    }}
                                    style={{
                                      width: '100%',
                                      textAlign: 'left',
                                      border: 'none',
                                      background: 'transparent',
                                      color: '#dc2626',
                                      fontSize: 13,
                                      fontWeight: 600,
                                      padding: '8px 10px',
                                      borderRadius: 6,
                                      cursor: isDeleting ? 'wait' : 'pointer',
                                    }}
                                  >
                                    {isDeleting ? 'Deleting…' : 'Delete Log'}
                                  </button>
                                </div>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
    </ContentPanel>
  )
}
