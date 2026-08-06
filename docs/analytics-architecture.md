# Analytics Architecture (post Analytics V2)

A map of every analytics pipeline in HabitSync and how data flows from raw logs
to the visualization layer. This is the "how it all fits together" doc; deep
dives live in the linked per-topic docs.

Related docs: [coaching-engine.md](./coaching-engine.md),
[analytics-engine-v2.md](./analytics-engine-v2.md),
[community-benchmark-engine.md](./community-benchmark-engine.md),
[consistency-engine.md](./consistency-engine.md),
[visualization-framework.md](./visualization-framework.md),
[visualization-ownership.md](./visualization-ownership.md).

## Two comparison layers

HabitSync now reasons about performance on **two axes**:

1. **Self-relative (V1 + V2):** how you compare to your own history — current
   form, weakness detection, skill rating. This is fully implemented.
2. **Population-relative (V2.5, foundation):** how you compare to an external
   community — percentile, rating band, goal gap. Interfaces + mock data only.

## High-level data flow

```
 Kovaaks CSV / manual logs
        │  import + dedup
        ▼
   Log records  ───────────────────────────────────────────────┐
        │                                                        │
        ▼                                                        ▼
  Session aggregation                                     Consistency Engine
  (per-scenario metrics)                                  (active days → streaks)
        │
        ├───────────────► Category Trends ─────────► Weakness Detection ─► Recommendation ─► Prescription
        │                       │                          │                    │
        │                       ▼                          ▼                    ▼
        │                 Current Form            (coaching pipeline — see coaching-engine.md)
        │                       │
        │                       ▼
        │                  Readiness (blends form + session context + human perf)
        │
        └───────────────► Analytics V2:  Weighted Attribution ─► Category Statistics ─► Skill Rating
                                                                        │
                                                                        ▼
                                                              Community Benchmarks (V2.5)
```

Everything below the import step feeds the **Visualization Translator**, which
reshapes analytics into presentation models. Charts never touch analytics
directly (see `visualization-framework.md`).

---

## Analytics Engine V2

Modular, visualization-independent engines in `src/lib/analytics-v2/`. Full
detail in [analytics-engine-v2.md](./analytics-engine-v2.md); summarized here for
the whole-system view.

### Weighted Category Attribution

```
scenarioName ─► attributeScenario()
                   │  1. explicit config weight map  (SCENARIO_CATEGORY_WEIGHTS)
                   │  2. keyword/curated classifier   (resolveScenarioClassification)
                   │  3. fallback { mixed: 1 }         (genuinely unknown only)
                   ▼
             CategoryWeightMap (fractions summing to 1.0)
```

Replaces the coarse single-category "Mixed" bucket with fractional weights. A
scenario can contribute e.g. `movement 0.5, tracking 0.5`. `Mixed` is reserved
for genuinely unknown scenarios and is never shown as a skill.

### Category Statistics (shared model)

`buildCategoryStatistics(sessions, opts)` accumulates weighted per-category
metric data into a `CategoryStatistics` record: `weightedSessions`,
`weightedAverage`, `recentWeightedAverage`, `bestValue`, `historicalPercent`,
`currentFormPercent`, `sampleCount`, `trend`, and `skillRating`. Intended to
become the single input for Current Form, Weakness, and Recommendations in V3.

### Skill Rating engine

```
performance  = 0.75·historical + 0.25·currentForm     (vs your own ceiling, 0..100)
reliability  = 0.4 + 0.6·(confidence/100)              (volume gate)
Skill Rating = performance · reliability
```

Confidence **gates** (multiplies) rather than adds, so a thinly-sampled category
can't read as elite. **Only the Skill Profile visualization consumes V2 today.**

### Community Benchmarks (V2.5 foundation)

`compareToBenchmark(rating, benchmark)` → `differenceFromAverage`,
`estimatedPercentile`, `ratingBand`, `differenceFromGoal`. Mock datasets only;
optional Skill Profile fields. See
[community-benchmark-engine.md](./community-benchmark-engine.md).

---

## V1 pipelines (self-relative, fully implemented)

These pre-date V2 and remain the source of truth for coaching and most cards.

### Current Form pipeline

```
categoryPerformanceRecords ─► buildCurrentFormOverviewSummary()
                                   │  percent of RECENT peak, form status,
                                   │  trend direction, per category
                                   ▼
                          CurrentFormOverviewItem[]
                                   │
        ┌──────────────────────────┴───────────────────────────┐
        ▼                                                        ▼
  "Current Form" aggregate card                 "Current Form by Category" (radar)
  (buildCurrentHealthSnapshot)                   (buildCategoryHealthModel)
```

- **Question:** "How am I performing right now (vs my recent best)?"
- **Metric:** `percentOfRecentPeak` per category; form status
  (`BELOW_BASELINE` / `RECOVERING` / `STABLE` …).
- `mixed` is excluded from the per-category view (not a real skill).

### Weakness pipeline

```
categoryTrendSummaries ─► buildCoachingTrendSummaries() (stabilized)
                                │
                                ▼
                       detectCategoryWeaknesses()  ─► WeaknessFinding[]
                                                        (declining, neglected,
                                                         low_volume, multi_factor…)
```

- **Question:** "Which categories are weak / need attention?"
- Feeds the recommendation engine and (via reconciliation) coaching insights.

### Recommendation pipeline

```
WeaknessFinding[] ─► generatePracticeRecommendations()
                          │  priority, severity, reason, suggestedScenarios
                          ▼
                   applyGraceToRecommendations()      (practice-grace)
                          ▼
                   coaching reconciliation             (see coaching-engine.md)
                          ▼
                   translateRecommendationsForIntent() (Phase 6A)
                          ▼
                   applyScenarioSelection()            (Phase 6B, diversify)
                          ▼
                   buildCoachingPrescriptionPlan()     (Phase 5.6A/7 — runs,
                                                         fatigue cost, sequence)
```

- **Question:** "What should I train today?"
- The **Weakness Snapshot** visualization is the sole owner of this question. Its
  cards reuse the prescription layer for run volume + fatigue cost.

### Readiness pipeline

```
sessionContextOverview + currentForm + humanPerformanceProfile
        │  buildReadinessProfile()
        ▼
   ReadinessProfile (state, score, warm-up, signals)
        │  buildCalibratedReadinessProfile() (+ warm-up profile, practice blocks)
        ▼
   Calibrated readiness → Readiness Snapshot (gauge)
```

- **Question:** "Am I ready to perform?"
- Blends recent form, session context, and human-performance signals. Marked for
  a cleaner pure-recovery metric in Analytics V3.

---

## Where each concept is owned (one question → one pipeline)

| Concept | Question | Pipeline (owner) |
|---|---|---|
| Skill Profile | "What am I actually good at?" | Analytics V2 Skill Rating (Preview) |
| Current Form | "How am I performing right now?" | Current Form (percent of recent peak) |
| Current Form by Category | "…in each category vs my recent best?" | Current Form (per category) |
| Weakness Snapshot | "What should I train today?" | Weakness → Recommendation → Prescription |
| Readiness | "Am I ready to perform?" | Readiness profile |
| Consistency | "Am I building the habit?" | Consistency Engine |
| Community (V2.5) | "How do I compare to others?" | Community Benchmark (mock) |

## Design principles

- **One question per visualization; one pipeline per concept.**
- **No fabricated math** — if a metric doesn't honestly exist, it's documented,
  not invented (e.g. absolute skill, pure recovery → deferred to V3).
- **Presentation is separate from analytics** — the translator layer is the only
  bridge; charts never call analytics.
- **V2 is additive** — V1 pipelines are untouched; only Skill Profile consumes V2.
