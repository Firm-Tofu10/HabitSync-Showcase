# Activity Summary Layer (Phase 6E)

## Purpose

Phase 6E improves **dashboard presentation** and establishes a reusable **activity summary contract** across archetypes. It is intentionally lightweight: no health algorithm changes, no readiness recalibration, and no scoring tuning.

Users see clearer activity summaries (training days week/month, streaks where available) and easier-to-understand health/form wording on the global dashboard.

## Ownership

| Concern | Owner |
|---------|--------|
| Summary contract and translators | `src/lib/analytics/activity-summary/` |
| Health score calculations | `src/lib/archetypes/archetype-health.ts` (**legacy — migrating**) | [habit-health.md](../architecture/system-specifications/habit-health.md) |
| Consistency / streak source data | `src/lib/human-performance/consistency-analytics.ts` (unchanged) |
| Global dashboard UI | `src/components/dashboard/GlobalDashboardView.tsx` |
| Platform summary assembly | `src/lib/archetypes/platform-analytics.ts` |

## Architecture

```
Per-archetype analytics (unchanged)
    ↓
Activity Summary translators (Phase 6E)   ← presentation mapping
    ↓
HabitPlatformSummary.activitySummary
    ↓
Global Dashboard cards
```

Dashboard eligibility filters habits **before** summary build:

```
habits from Supabase
    ↓
filterHabitsForPlatformDashboard()   ← excludes preview archetypes
    ↓
buildHabitPlatformSummary() per eligible habit
```

Preview archetypes (`running`, `reading`, `weightlifting`) are excluded by archetype `status === 'preview'`, not by hardcoded habit names. This removes placeholder clutter (e.g. habits created with preview archetypes) without assuming a fixed habit count.

### Dashboard filtering regression (fixed)

Phase 6E initially filtered habits with `supportsPlatformDashboard()` returning `false` when `activity_archetype_id` was `null`. Legacy Aim Training habits created before the archetype column often have a **null** id, while `buildHabitPlatformSummary()` already defaults null to `aim_training`.

**Fix:** `supportsPlatformDashboard()` resolves via `getActivityArchetypeOrDefault(archetypeId)` so null, undefined, and empty string inherit the same `aim_training` default as the summary builder. Preview and unsupported archetypes (`custom`) remain excluded by status and platform support list.

## Summary contract

### `HabitActivitySummary`

| Field | Description |
|-------|-------------|
| `archetypeId` | Source archetype |
| `title` | Card section title (e.g. "Training Days") |
| `metrics` | Multi-row display metrics (`label`, `value`, optional `sublabel`, optional `group`) |
| `weekCount` | Distinct active days this week when applicable |
| `monthCount` | Distinct active days this month when applicable |
| `currentStreak` | Current consecutive-day streak when source provides it |
| `longestStreak` | Longest historical consecutive-day streak when computable |
| `status` | Optional coarse activity status |
| `trend` | Optional trend hint (reserved) |

### Archetype coverage (Phase 6E)

| Archetype | Summary title | Metrics |
|-----------|---------------|---------|
| Aim Training | Activity & Consistency | **Activity:** This week, This month (training days) · **Consistency:** Current streak, Longest streak |
| Water Intake | Hydration | **Activity:** Today, Goal progress · **Consistency:** Current streak |
| Learning | Learning Activity | **Activity:** Lessons today, This week, This month (lessons completed) · **Consistency:** Current streak, Longest streak, Last completion date |

**Metric wording (presentation):** Aim Training uses **This week** / **This month** labels (not bare "Week"/"Month"). Values come from `trainingDaysThisWeek` and `trainingDaysThisMonth` in consistency analytics — Monday-start calendar week and calendar month respectively. This avoids implying a rolling 30-day window that is not currently computed.

**Learning metric definitions (Phase 7A):**
- `Lessons today` — count of `lessonCompleted` sessions on `referenceDate`.
- `This week` — count of `lessonCompleted` sessions from `startOfWeek(referenceDate)` through `referenceDate`.
- `This month` — count of `lessonCompleted` sessions from `startOfMonth(referenceDate)` through `referenceDate`.
- `Current streak` — existing learning study-day streak from `analytics.currentForm.studyDayStreak`.
- `Longest streak` — longest consecutive-day run across unique lesson-completion dates.
- `Last completion` — latest date with `lessonCompleted = true`, or `No completions yet`.

**Grouped display:** When metrics include both `activity` and `consistency` groups, the global dashboard renders two labeled sections. See `metric-groups.ts` and `ActivitySummaryMetricsSection`.

### TODOs (documented, not blocking)

- **Water longest streak** — requires historical goal-hit streak scan in `water-intake` layer. (Beta backlog)

## Health presentation

`presentFormStatus()` / legacy alias `presentHealthStatus()` maps **Performance Form** statuses to user-friendly labels (not Habit Health). Presentation only — no calculation changes.

Examples (Current Form v2 / Presentation Language Contract):

| Status | Label | Description |
|--------|-------|-------------|
| RECOVERING | Off Pace | Slightly below your normal performance trend. |
| STABLE | Expected | Performing within your normal range. |
| BELOW_BASELINE | Underperforming | Performance below your recent peak — not Health or Consistency. |
| (comparative + ≤4 samples) | Baseline forming | Metric-audit Low confidence gate |
| Declining (lifestyle) | Declining | Recent performance decreasing. |

Used on global dashboard cards (`currentFormLabel`, `currentFormDescription`) via Platform Summary. Aim Activity Summary keeps title **Activity & Consistency** with subtitle *Attendance & frequency — not skill performance*.

## Dashboard responsibilities

### Global dashboard (`GlobalDashboardView`)

- Renders multi-metric activity summary grid per habit card
- Shows health score (unchanged calculation)
- Shows coaching state and form label + description
- Handles zero eligible habits vs zero total habits with distinct copy

### Platform analytics (`platform-analytics.ts`)

- Filters habits via `filterHabitsForPlatformDashboard`
- Builds `activitySummary` via `buildActivitySummary`
- Applies `presentHealthStatus` for form presentation fields

## Module layout

```
src/lib/analytics/activity-summary/
  types.ts                    — HabitActivitySummary contract
  streak-utils.ts             — longest streak from date lists (read-only)
  health-presentation.ts      — status label/description mapping
  summary-translators.ts      — per-archetype translators
  build-activity-summary.ts   — orchestrator
  dashboard-eligibility.ts    — preview archetype filtering
  metric-groups.ts            — activity vs consistency grouping for UI
  index.ts
```

## Future expansion

- Month/week activity for Water and Learning archetypes
- Longest streak for Water and Learning (see TODOs above)
- Metric confidence badges per [metric-audit.md](./metric-audit.md)
- Planned archetypes (Walking, Meditation) register translators when modules ship

## Non-goals

- Health score algorithm changes
- Readiness recalibration
- Recommendation, weakness, prescription, explainability, or evaluation changes
- Threshold or scoring tuning
- Removing preview archetypes from habit **creation** (only hidden from platform dashboard)

## Related documentation

- [coaching-engine.md](./coaching-engine.md) — full coaching pipeline
- [dashboard-philosophy.md](./dashboard-philosophy.md) — dashboard as output layer
- [metric-audit.md](./metric-audit.md) — metric trust and labeling
- [roadmap-monday.md](./roadmap-monday.md) — placeholder archetype policy
