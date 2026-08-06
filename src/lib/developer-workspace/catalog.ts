/**
 * Engineering Catalog — canonical owner of curated engineering entities.
 *
 * Planning authority during migration: docs/project/roadmap.md
 * Catalog presents Product Readiness engineering state for the workspace.
 * Do not duplicate these entities in presentation pages.
 *
 * Flow: Engineering Sources → Catalog → Engineering Summary → Developer Workspace
 */

import type {
  ArchitectureDocLink,
  ArchitectureHealthSignal,
  CurrentMilestone,
  DeveloperUtility,
  DeveloperWorkspaceNavItem,
  EngineeringInitiative,
  EngineeringTimelineEvent,
  KnownIssue,
  KnownIssueSystem,
  ProductReadinessTask,
  ProductReadinessTaskStatus,
} from './types'

export const DEVELOPER_WORKSPACE_NAV: readonly DeveloperWorkspaceNavItem[] = [
  {
    id: 'overview',
    href: '/developer',
    label: 'Overview',
    description: 'Engineering snapshot from Engineering Summary',
  },
  {
    id: 'roadmap',
    href: '/developer/roadmap',
    label: 'Engineering Roadmap',
    description: 'Initiatives, completion, blockers',
  },
  {
    id: 'milestone',
    href: '/developer/milestone',
    label: 'Current Milestone',
    description: 'Completed → Current → Next + exit criteria',
  },
  {
    id: 'known-issues',
    href: '/developer/known-issues',
    label: 'Known Issues',
    description: 'Severity, system, status',
  },
  {
    id: 'product-readiness',
    href: '/developer/product-readiness',
    label: 'Product Readiness',
    description: 'Completed / In Progress / Outstanding / Blocked',
  },
  {
    id: 'timeline',
    href: '/developer/timeline',
    label: 'Engineering Timeline',
    description: 'Architectural evolution',
  },
  {
    id: 'architecture',
    href: '/developer/architecture',
    label: 'Architecture Documents',
    description: 'Contracts with maturity',
  },
  {
    id: 'engines',
    href: '/developer/engines',
    label: 'Engine Inspector',
    description: 'Platform Summary engine contracts',
  },
  {
    id: 'habits',
    href: '/developer/habits',
    label: 'Habit Inspector',
    description: 'Configuration and summaries',
  },
  {
    id: 'logging',
    href: '/developer/logging',
    label: 'Logging Inspector',
    description: 'Evidence and opportunities',
  },
  {
    id: 'activity',
    href: '/developer/activity',
    label: 'Developer Activity',
    description: 'Temporary utilities and migration candidates',
  },
] as const

export const ARCHITECTURE_HEALTH: readonly ArchitectureHealthSignal[] = [
  {
    id: 'architecture-ownership',
    label: 'Architecture Ownership',
    status: 'healthy',
    category: 'Architecture Ownership',
    detail: 'Engine / Platform / Presentation ownership contracts remain documented and stable.',
  },
  {
    id: 'engine-contracts',
    label: 'Engine Contracts',
    status: 'healthy',
    category: 'Engine Contracts',
    detail: 'Consistency, Health, Performance, Coaching, Readiness ownership unchanged.',
  },
  {
    id: 'platform-summary',
    label: 'Platform Summary',
    status: 'healthy',
    category: 'Platform Summary',
    detail: 'Dashboard and Overview consume HabitPlatformSummary — no per-surface engine rebuild.',
  },
  {
    id: 'shared-presentation',
    label: 'Shared Presentation',
    status: 'healthy',
    category: 'Shared Presentation',
    detail: 'sharedPresentation owns labels shared across Dashboard and Overview.',
  },
  {
    id: 'dashboard-experience',
    label: 'Dashboard Experience',
    status: 'watch',
    category: 'Presentation',
    detail:
      'DEA v2: Quick Workspace + Workflow Hubs documented. Phase 2 launchers shipped; Import/Manual Aim routing is a known stopgap until Hubs.',
  },
  {
    id: 'coaching-recommendation-sot',
    label: 'Coaching Recommendation SoT',
    status: 'healthy',
    category: 'Architecture Ownership',
    detail:
      'Aim Dashboard/Overview/Analytics consume CoachingResult. Remaining: calibration & warm-up ownership decisions; lifestyle Overview parity.',
  },
  {
    id: 'engineering-platform',
    label: 'Engineering Platform',
    status: 'watch',
    category: 'Engineering Platform',
    detail: 'Catalog → Summary → Workspace migration in progress; Catalog is the write surface.',
  },
  {
    id: 'documentation',
    label: 'Documentation',
    status: 'watch',
    category: 'Documentation',
    detail: 'Roadmap markdown remains planning authority until Catalog sync is automated.',
  },
  {
    id: 'testing',
    label: 'Testing',
    status: 'healthy',
    category: 'Testing',
    detail: 'Workspace and presentation suites green on last Product Readiness pass.',
  },
  {
    id: 'known-issues-signal',
    label: 'Known Issues',
    status: 'watch',
    category: 'Known Issues',
    detail: 'Open medium issues: Developer Role auth deferred; calendar hierarchy blocked on start dates.',
  },
  {
    id: 'blocked-work',
    label: 'Blocked Work',
    status: 'attention',
    category: 'Blocked Work',
    detail: 'Calendar-aware streak hierarchy and streak start-date exposure remain blocked.',
  },
  {
    id: 'debug-panel',
    label: 'Product-surface debug tools',
    status: 'attention',
    category: 'Engineering Platform',
    detail: 'Expectation debug panel still mounts on Dashboard in development — migrate to inspectors.',
  },
] as const

export const CURRENT_MILESTONE: CurrentMilestone = {
  id: 'product-readiness',
  name: 'Product Readiness',
  phase: 'Closed Alpha / dogfooding',
  summary:
    'Stabilize presentation ownership, Platform Summary consumption, and validation contracts so daily dogfooding is trustworthy before Beta readiness.',
  completed: [
    'Canonical streak presentation ownership migration',
    'Hierarchical streak semantics (fixed-duration daily decomposition)',
    'Shared Platform Summary migration (Dashboard + Overview)',
    'Requirement Evaluation Stage 3C legacy retirement',
    'Developer Workspace shell + discoverability',
    'Developer Workspace UX & observability pass',
  ],
  current: [
    'Engineering Platform — Catalog → Summary → Workspace',
    'Dashboard Experience Architecture v2 — Context + Quick Workspace; Hubs documented future',
    'Aim Coaching/Overview presentation migration complete — CoachingResult SoT across safe surfaces',
    'Closed Alpha dogfooding against ownership contracts',
    'Consolidate remaining temporary developer tools into this workspace',
  ],
  next: [
    'Calibration ownership decision',
    'Warm-up / Ready-to-Play ownership decision',
    'Learning / Water / Sleep Overview parity',
    'Quick Workspace evolution (habit selector; inline Import/Manual without Aim-only coupling)',
    'Manual Entry Hub + Import Hub',
    'Daily Guidance layer (Platform Summary / CoachingResult consumption only)',
    'Execution Planning Engine (above Coaching)',
    'Relocate Profile into Settings; relocate expectation debug panel',
    'Global Search / Command Search + UX telemetry (later)',
    'Expose streak start dates on Platform Summary (field exposure only)',
    'Beta readiness gate after Product Readiness exits cleanly',
  ],
  exitCriteria: [
    'Calendar hierarchy support unblocked (streak start dates on Platform Summary) or explicitly deferred',
    'Vacation validation confirmed under dogfooding',
    'Closed Alpha validation scenarios classified per alpha-audit',
    'Dashboard debug panel migrated out of product chrome',
    'Dashboard Experience Architecture v2 Phase A ownership surgery complete (or explicitly deferred)',
    'Remaining Product Readiness outstanding tasks closed or re-scoped',
  ],
}

export const ENGINEERING_INITIATIVES: readonly EngineeringInitiative[] = [
  {
    id: 'shared-platform-summary',
    title: 'Shared Platform Summary',
    description:
      'Dashboard and Overview consume HabitPlatformSummary.sharedPresentation; Overview extends with timeline/analytics only.',
    category: 'Presentation',
    priority: 1,
    status: 'completed',
    progress: 1,
    milestoneId: 'product-readiness',
    phase: 'alpha',
    dependencies: ['platform-summary-composition'],
    blockedBy: [],
    documentation: [
      'docs/architecture/experience-architecture/shared-platform-summary.md',
    ],
    completionCriteria: [
      'Dashboard cards consume sharedPresentation',
      'Overview strips consume sharedPresentation',
      'No per-surface health/streak label rebuild',
    ],
    unlocks: ['developer-workspace', 'calendar-streak-hierarchy'],
    completedOn: '2026-07-28',
  },
  {
    id: 'hierarchical-streak-semantics',
    title: 'Hierarchical Streak Semantics',
    description:
      'Daily streaks decompose into fixed 7-day weeks + remainder days; weekly/monthly stay native; calendar years/months blocked on start dates.',
    category: 'Presentation',
    priority: 2,
    status: 'completed',
    progress: 1,
    milestoneId: 'product-readiness',
    phase: 'alpha',
    dependencies: ['shared-platform-summary'],
    blockedBy: [],
    documentation: [
      'docs/architecture/experience-architecture/streak-calendar-hierarchy-gap.md',
    ],
    completionCriteria: [
      'No fabricated unit conversions',
      'Daily fixed-duration hierarchy restored',
      'Weekly/monthly remain native',
    ],
    completedOn: '2026-07-28',
  },
  {
    id: 'developer-workspace',
    title: 'Developer Workspace / Engineering Platform',
    description:
      'Permanent internal engineering surface: Catalog → Summary → Workspace presentation.',
    category: 'Tooling',
    priority: 3,
    status: 'active',
    progress: 0.9,
    milestoneId: 'product-readiness',
    phase: 'alpha',
    dependencies: ['shared-platform-summary'],
    blockedBy: [],
    documentation: [
      'docs/developer-workspace/README.md',
      'docs/developer-workspace/engineering-platform.md',
      'docs/developer-workspace/engineering-evolution-contract.md',
      'docs/developer-workspace/engineering-language-contract.md',
      'docs/development/developer-console.md',
    ],
    completionCriteria: [
      'Engineering Catalog owns entities',
      'Engineering Summary owns shared presentation aggregates',
      'All workspace pages consume Summary',
      'Engineering Evolution Contract published and linked',
    ],
    unlocks: ['product-readiness-validation', 'dashboard-experience-v2'],
    startedOn: '2026-07-28',
  },
  {
    id: 'dashboard-experience-v2',
    title: 'Dashboard Experience Architecture v2',
    description:
      'Daily OS: Focus, Daily Context, Quick Workspace, Daily Guidance (future), Workflow Hubs (Manual Entry / Import), Global Search. Docs pass 2026-07-29 captured Workspace → Hub → Implementation ownership.',
    category: 'Presentation',
    priority: 3,
    status: 'active',
    progress: 0.45,
    milestoneId: 'product-readiness',
    phase: 'alpha',
    dependencies: ['shared-platform-summary', 'developer-workspace'],
    blockedBy: [],
    documentation: [
      'docs/architecture/experience-architecture/dashboard-experience-architecture-v2.md',
      'docs/architecture/experience-architecture/ux-architecture-principles.md',
      'docs/architecture/experience-architecture/dashboard-ux-contracts.md',
      'docs/project/roadmap.md',
    ],
    completionCriteria: [
      'Experience authority docs include Daily Context / Guidance / Quick Workspace / Workflow Hubs / Search',
      "Today's Focus remains the visual action anchor",
      'Daily Context presents operating context without duplicating Settings SoT',
      'Import/Manual no longer permanently Aim-only once Hubs ship (or explicitly deferred)',
      'Expectation debug panel relocated off product Dashboard',
      'Settings + Insights shell destinations exist (or explicitly deferred)',
    ],
    unlocks: [
      'product-readiness-validation',
      'daily-guidance-layer',
      'global-search',
      'manual-entry-hub',
      'import-hub',
      'quick-workspace-evolution',
      'execution-planning-engine',
    ],
    startedOn: '2026-07-28',
  },
  {
    id: 'coaching-recommendation-ownership',
    title: 'Coaching Recommendation Ownership Migration',
    description:
      'Dashboard+Overview+Analytics Aim share CoachingResult. IntentPlan presents from prescription; AimAnalyticsVisuals no longer regenerates recommendations.',
    category: 'Architecture',
    priority: 2,
    status: 'completed',
    progress: 1,
    milestoneId: 'product-readiness',
    phase: 'alpha',
    dependencies: ['shared-platform-summary'],
    blockedBy: [],
    documentation: [
      'docs/architecture/experience-architecture/coaching-recommendation-ownership.md',
      'docs/validation/investigations/coaching-recommendation-ownership.md',
      'docs/validation/investigations/coaching-migration-overlays.md',
      'docs/architecture/system-specifications/coaching.md',
    ],
    completionCriteria: [
      'Investigation questions answered with evidence',
      'Dashboard and Overview Aim consume same CoachingResult (confirmed)',
      'AimAnalyticsVisuals no longer calls generatePracticeRecommendations directly',
    ],
    unlocks: ['daily-guidance-layer', 'execution-planning-engine'],
  },
  {
    id: 'training-intent-investigation',
    title: 'Training Intent / Warm-up Evaluation Investigation',
    description:
      'Aim Training Intent wiring aligned: Dashboard loads persisted intent; dailySummary focus from prescription; Overview uses habitReadiness.',
    category: 'Architecture',
    priority: 2,
    status: 'completed',
    progress: 1,
    milestoneId: 'product-readiness',
    phase: 'alpha',
    dependencies: ['coaching-recommendation-ownership'],
    blockedBy: [],
    documentation: [
      'docs/validation/investigations/training-intent-evaluation.md',
      'docs/architecture/system-specifications/training-intent.md',
      'docs/live-data-observations.md',
    ],
    completionCriteria: [
      'Investigation questions answered with code citations (done)',
      'Influence matrix confirmed; gaps filed as wiring vs tuning (done in investigation)',
      'Product decisions recorded for Dashboard wiring + dailySummary + Overview readiness dual path',
    ],
    unlocks: ['execution-planning-engine'],
  },
  {
    id: 'execution-planning-engine',
    title: 'Execution Planning Engine',
    description:
      'Future engine above Coaching: Must Do / Should Do / Nice To Have daily mission from habits, capacity, readiness, coaching.',
    category: 'Architecture',
    priority: 7,
    status: 'planned',
    progress: 0,
    milestoneId: 'beta',
    phase: 'beta',
    dependencies: ['coaching-recommendation-ownership', 'training-intent-investigation'],
    blockedBy: [],
    documentation: [
      'docs/architecture/experience-architecture/execution-planning.md',
    ],
    completionCriteria: [
      'Spec accepted; consumes CoachingResult only',
      'Does not replace Focus contracts or invent parallel coaching',
    ],
  },
  {
    id: 'weekly-mock-interview-habit',
    title: 'Weekly Mock Interview habit',
    description:
      'Future archetype example: structured mock interview practice for internships (behavioral, technical, language coaching, feedback).',
    category: 'Presentation',
    priority: 8,
    status: 'planned',
    progress: 0,
    milestoneId: 'beta',
    phase: 'beta',
    dependencies: [],
    blockedBy: [],
    documentation: [
      'docs/architecture/experience-architecture/interview-preparation.md',
    ],
    completionCriteria: [
      'Archetype design accepted',
      'Logging + Consistency path defined without engine ownership violations',
    ],
    unlocks: ['interview-preparation-module'],
  },
  {
    id: 'interview-preparation-module',
    title: 'Interview Preparation module',
    description:
      'Long-term module: question history, weak topics, confidence, vocabulary growth, internship readiness.',
    category: 'Presentation',
    priority: 9,
    status: 'planned',
    progress: 0,
    milestoneId: 'beta',
    phase: 'beta',
    dependencies: ['weekly-mock-interview-habit'],
    blockedBy: [],
    documentation: [
      'docs/architecture/experience-architecture/interview-preparation.md',
    ],
    completionCriteria: [
      'Module ownership documented',
      'Does not fork Coaching Recommendation SoT',
    ],
  },
  {
    id: 'quick-workspace-evolution',
    title: 'Quick Workspace evolution',
    description:
      'Evolve Phase 2 Quick Actions into documented Quick Workspace: one expanded panel, hub shortcuts, stop Aim-only Import/Manual coupling.',
    category: 'Presentation',
    priority: 4,
    status: 'planned',
    progress: 0,
    milestoneId: 'product-readiness',
    phase: 'alpha',
    dependencies: ['dashboard-experience-v2'],
    blockedBy: [],
    documentation: [
      'docs/architecture/experience-architecture/dashboard-experience-architecture-v2.md',
    ],
    completionCriteria: [
      'Launchers map to Workspace → Hub → Implementation',
      'Quick Log habit selector available',
      'Inline Import / Manual no longer Aim-only deep links when Hubs exist',
    ],
  },
  {
    id: 'manual-entry-hub',
    title: 'Manual Entry Hub',
    description:
      'Application-level hub: choose activity across archetypes, launch appropriate manual logger; recent/favorites future.',
    category: 'Presentation',
    priority: 5,
    status: 'planned',
    progress: 0,
    milestoneId: 'product-readiness',
    phase: 'alpha',
    dependencies: ['dashboard-experience-v2'],
    blockedBy: [],
    documentation: [
      'docs/architecture/experience-architecture/dashboard-experience-architecture-v2.md',
    ],
    completionCriteria: [
      'Hub owns activity selection for manual entry',
      'Dashboard Quick Workspace shortcuts into Hub without replacing it',
    ],
  },
  {
    id: 'import-hub',
    title: 'Import Hub',
    description:
      'Application-level hub: import sources, integrations, history, failures, sync status. Dashboard hosts streamlined inline importer only.',
    category: 'Presentation',
    priority: 5,
    status: 'planned',
    progress: 0,
    milestoneId: 'product-readiness',
    phase: 'alpha',
    dependencies: ['dashboard-experience-v2'],
    blockedBy: [],
    documentation: [
      'docs/architecture/experience-architecture/dashboard-experience-architecture-v2.md',
    ],
    completionCriteria: [
      'Hub owns import selection and history',
      'Dashboard does not hard-wire Import solely to Aim Training',
    ],
  },
  {
    id: 'daily-guidance-layer',
    title: 'Daily Guidance Layer',
    description:
      'Pre-work briefing strip: coaching, readiness, health warnings — complements Focus; consumes Platform Summary only.',
    category: 'Presentation',
    priority: 5,
    status: 'planned',
    progress: 0,
    milestoneId: 'product-readiness',
    phase: 'alpha',
    dependencies: ['dashboard-experience-v2', 'coaching-recommendation-ownership'],
    blockedBy: [],
    documentation: [
      'docs/architecture/experience-architecture/dashboard-experience-architecture-v2.md',
    ],
    completionCriteria: [
      'Guidance strip consumes Platform Summary / CoachingResult without parallel engine path',
      'Does not replace Remaining Focus',
    ],
  },
  {
    id: 'global-search',
    title: 'Global Search / Command Search',
    description:
      'Shell navigation + commands + future AI entry; UX telemetry informs IA. Does not duplicate workflows.',
    category: 'Presentation',
    priority: 6,
    status: 'planned',
    progress: 0,
    milestoneId: 'beta',
    phase: 'beta',
    dependencies: ['dashboard-experience-v2'],
    blockedBy: [],
    documentation: [
      'docs/architecture/experience-architecture/dashboard-experience-architecture-v2.md',
    ],
    completionCriteria: [
      'Search locates habits, pages, actions, settings',
      'Commands launch existing workflows only',
      'Privacy-first telemetry feeds product decisions',
    ],
  },
  {
    id: 'product-readiness-validation',
    title: 'Product Readiness Validation',
    description:
      'Continue Closed Alpha dogfooding and validation against alpha-audit contracts without changing engine ownership.',
    category: 'Validation',
    priority: 4,
    status: 'active',
    progress: 0.55,
    milestoneId: 'product-readiness',
    phase: 'alpha',
    dependencies: ['developer-workspace', 'dashboard-experience-v2'],
    blockedBy: [],
    documentation: ['docs/validation/alpha-audit.md', 'docs/roadmap/alpha.md'],
    completionCriteria: [
      'alpha-audit scenarios classified',
      'No ownership violations in validation fixes',
    ],
  },
  {
    id: 'calendar-streak-hierarchy',
    title: 'Calendar-aware streak hierarchy',
    description:
      'Requires Consistency / Platform Summary to expose authoritative streak start dates (currentStreakStartedOn).',
    category: 'Architecture',
    priority: 5,
    status: 'blocked',
    progress: 0.1,
    milestoneId: 'product-readiness',
    phase: 'alpha',
    dependencies: ['hierarchical-streak-semantics', 'shared-platform-summary'],
    blockedBy: ['missing-streak-start-dates'],
    documentation: [
      'docs/architecture/experience-architecture/streak-calendar-hierarchy-gap.md',
    ],
    completionCriteria: [
      'currentStreakStartedOn on ConsistencyStreakResult',
      'Presentation builds remainder calendar hierarchy without fabrication',
    ],
  },
  {
    id: 'beta-readiness',
    title: 'Beta Readiness',
    description: 'Deferred until Product Readiness / Closed Alpha validation exits cleanly.',
    category: 'Validation',
    priority: 6,
    status: 'planned',
    progress: 0,
    milestoneId: 'beta',
    phase: 'beta',
    dependencies: ['product-readiness-validation'],
    blockedBy: ['product-readiness-incomplete'],
    documentation: ['docs/roadmap/beta.md'],
    completionCriteria: ['Product Readiness exit criteria satisfied'],
  },
] as const

/** @deprecated Use ENGINEERING_INITIATIVES — alias for Summary/pages during migration. */
export const ROADMAP_INITIATIVES = ENGINEERING_INITIATIVES

export const KNOWN_ISSUES: readonly KnownIssue[] = [
  {
    id: 'issue-streak-start-date',
    severity: 'medium',
    title: 'Calendar streak hierarchy blocked',
    summary:
      'Platform Summary does not expose currentStreakStartedOn / activeStreakStartedOn; years/months hierarchy remains unavailable.',
    area: 'Consistency → Platform Summary → Presentation',
    system: 'Platform Summary',
    status: 'watching',
  },
  {
    id: 'issue-dashboard-debug-panel',
    severity: 'low',
    title: 'Dashboard expectation debug panel still on product surface',
    summary:
      'Development-only debug panel still mounts under GlobalDashboardView; should migrate fully into Developer Workspace.',
    area: 'Developer tooling',
    system: 'Developer Tooling',
    status: 'open',
  },
  {
    id: 'issue-dashboard-global-settings',
    severity: 'low',
    title: 'Profile still lives below the Dashboard daily surface',
    summary:
      "Today's Context now owns Time / Vacation / Create Habit near Focus. ProfileSummaryCard remains below the dashboard — candidate for Settings in a later phase.",
    area: 'Presentation / Dashboard',
    system: 'Presentation',
    status: 'open',
  },
  {
    id: 'issue-aim-only-import-manual',
    severity: 'medium',
    title: 'Dashboard Import/Manual still Aim-only deep links',
    summary:
      'Phase 2 Quick Workspace routes Import/Manual into Aim Training because Manual Entry Hub and Import Hub do not exist yet — documented stopgap in DEA v2 §6C.',
    area: 'Presentation / Dashboard',
    system: 'Presentation',
    status: 'open',
  },
  {
    id: 'issue-coaching-recommendation-dual-path',
    severity: 'low',
    title: 'Aim Analytics recommendation dual path — migrated to CoachingResult',
    summary:
      'Resolved 2026-07-30: AimAnalyticsVisuals and AimVisualSummary consume habitCoaching.prescription. IntentPlan presents from CoachingResult; calibration/warm-up remain non-coaching personalization.',
    area: 'Coaching → Presentation',
    system: 'Presentation',
    status: 'mitigated',
  },
  {
    id: 'issue-roadmap-json-sync',
    severity: 'low',
    title: 'Generated roadmap.json can drift from project/roadmap.md',
    summary:
      'Engineering Catalog is curated in TypeScript; generated JSON and markdown planning authority must stay aligned.',
    area: 'Documentation / roadmap system',
    system: 'Documentation',
    status: 'watching',
  },
  {
    id: 'issue-developer-role-auth',
    severity: 'medium',
    title: 'Developer Role authorization not implemented',
    summary:
      'Access currently gated by NODE_ENV / HABITSYNC_DEVELOPER_WORKSPACE. Full developer-role authorization is documented but deferred.',
    area: 'Platform access control',
    system: 'Developer Tooling',
    status: 'open',
  },
] as const

export const PRODUCT_READINESS_TASKS: readonly ProductReadinessTask[] = [
  {
    id: 'pr-shared-platform-summary',
    title: 'Shared Platform Summary migration',
    status: 'done',
    summary: 'sharedPresentation owned by Platform Summary; Dashboard and Overview consume it.',
  },
  {
    id: 'pr-hierarchical-streak',
    title: 'Hierarchical streak semantics',
    status: 'done',
    summary: 'Fixed-duration daily decomposition restored; no fabricated calendar hierarchy.',
  },
  {
    id: 'pr-developer-workspace',
    title: 'Developer Workspace shell + discoverability',
    status: 'done',
    summary: 'Navigable /developer surface with development-only App Top Nav entry.',
  },
  {
    id: 'pr-developer-workspace-ux',
    title: 'Developer Workspace UX & observability',
    status: 'done',
    summary: 'Human-first inspectors, storytelling pages, persistent return navigation.',
  },
  {
    id: 'pr-engineering-platform',
    title: 'Engineering Platform (Catalog → Summary → Workspace)',
    status: 'in_progress',
    summary: 'Single authoritative engineering state; pages become presentation consumers.',
  },
  {
    id: 'pr-dashboard-context-bar',
    title: "Dashboard Today's Context bar",
    status: 'done',
    summary:
      "Compact Today's Context under Focus: date, timezone, capacity, vacation + actions; Create Habit relocated from page footer.",
  },
  {
    id: 'pr-dashboard-experience-docs',
    title: 'Dashboard Experience documentation pass',
    status: 'done',
    summary:
      'Canonicalized Daily Context, Daily Guidance, Quick Actions, Global Search, UX telemetry, and ownership layers in DEA v2 + Catalog.',
  },
  {
    id: 'pr-dashboard-experience-v2',
    title: 'Dashboard Experience Architecture v2',
    status: 'in_progress',
    summary:
      'Daily OS: Focus + Context shipped partial; Guidance / Search / Settings / Insights / ownership migration remain future work.',
  },
  {
    id: 'pr-daily-context-presentation',
    title: 'Daily Context presentation refinement',
    status: 'outstanding',
    summary:
      'Expand Habit Day identity, weekday/weekend awareness; keep operating-context framing (not Settings dump).',
  },
  {
    id: 'pr-daily-guidance-layer',
    title: 'Daily Guidance layer',
    status: 'outstanding',
    summary:
      'Pre-work briefing strip from Platform Summary coaching / readiness / health — complements Focus only.',
  },
  {
    id: 'pr-quick-actions-refinement',
    title: 'Quick Actions (Phase 2)',
    status: 'done',
    summary:
      'Quick Actions under Context: Quick Log, New Habit, Vacation, Time Zone, Import, Manual — launch existing workflows only.',
  },
  {
    id: 'pr-quick-workspace-docs',
    title: 'Quick Workspace & Workflow Hubs documentation',
    status: 'done',
    summary:
      'Canonicalized Quick Workspace, Manual Entry Hub, Import Hub, Quick Log evolution, and Dashboard → Workspace → Hub → Implementation ownership.',
  },
  {
    id: 'pr-coaching-intent-docs-pass',
    title: 'Coaching / Execution / Interview documentation pass',
    status: 'done',
    summary:
      'Opened coaching + Training Intent investigations; coaching recommendation ownership rule; Execution Planning + Interview Preparation future docs.',
  },
  {
    id: 'pr-coaching-recommendation-ownership',
    title: 'Coaching Recommendation Ownership Migration',
    status: 'done',
    summary:
      'Dashboard+Overview+Analytics Aim share CoachingResult. IntentPlan presents from prescription; narrative intent/warmup enrichment removed.',
  },
  {
    id: 'pr-aim-analytics-recommendation-drift',
    title: 'Aim Analytics recommendation drift cleanup',
    status: 'done',
    summary:
      'AimAnalyticsVisuals consumes habitCoaching.prescription via buildWeaknessSnapshotFromPrescription.',
  },
  {
    id: 'pr-coaching-overlay-migration',
    title: 'Aim Coaching overlay presentation migration',
    status: 'done',
    summary:
      'Overview IntentPlan from CoachingResult; stop intent/warmup narrative mutation; calibration/warmup personalization gaps documented.',
  },
  {
    id: 'pr-training-intent-investigation',
    title: 'Training Intent Investigation',
    status: 'done',
    summary:
      'Audit complete; wiring alignment shipped: Dashboard peekIntent, intent-aware dailySummary focus, Overview habitReadiness SoT.',
  },
  {
    id: 'pr-training-intent-dashboard-wiring',
    title: 'Dashboard Training Intent wiring',
    status: 'done',
    summary:
      'buildAimPlatformSummary loads localTrainingIntentStore.peekIntent and passes selectedIntent when persisted.',
  },
  {
    id: 'pr-training-intent-daily-summary-fidelity',
    title: 'Aim dailySummary intent fidelity',
    status: 'done',
    summary:
      'runAimCoachingPipeline formats recommendedFocus from intent-aware prescription after translation/gates.',
  },
  {
    id: 'pr-overview-readiness-sot',
    title: 'Overview habitReadiness source of truth',
    status: 'done',
    summary:
      'Overview/Analytics presentHabitReadinessProfile maps habitReadiness; legacy buildReadinessProfile no longer used on those surfaces.',
  },
  {
    id: 'pr-habit-overview-completion',
    title: 'Habit Overview completion pass',
    status: 'done',
    summary:
      'Aim Overview is the canonical habit surface: prescription-backed Weakness Snapshot, Form v2 labels, readiness in hero, IntentPlan from CoachingResult.',
  },
  {
    id: 'pr-warmup-evaluation-investigation',
    title: 'Warmup Evaluation Investigation',
    status: 'done',
    summary:
      'Wiring verified (behavioral validation). Remaining: Warm-up / Ready-to-Play ownership decision — not formula tuning.',
  },
  {
    id: 'pr-calibration-ownership',
    title: 'Calibration ownership decision',
    status: 'outstanding',
    summary:
      'Decide whether personal readiness calibration stays Training Intent overlay, moves to ReadinessResult, or stays presentation-only.',
  },
  {
    id: 'pr-warmup-ready-to-play-ownership',
    title: 'Warm-up / Ready-to-Play ownership decision',
    status: 'outstanding',
    summary:
      'Decide owner for personal warm-up sequence, cold/warming, ready-to-play — vs optional Coaching contract expansion.',
  },
  {
    id: 'pr-coaching-contract-expansion',
    title: 'Coaching contract expansion (optional)',
    status: 'outstanding',
    summary:
      'Optional: serialize intent-plan / warm-up summary on CoachingResult if product wants one plan object.',
  },
  {
    id: 'pr-lifestyle-overview-parity',
    title: 'Learning / Water / Sleep Overview parity',
    status: 'outstanding',
    summary:
      'Converge lifestyle Overview surfaces onto the same Platform Summary / CoachingResult presentation patterns as Aim.',
  },
  {
    id: 'pr-execution-planning-engine',
    title: 'Execution Planning Engine',
    status: 'outstanding',
    summary:
      'Future: Must Do / Should Do / Nice To Have daily mission above Coaching.',
  },
  {
    id: 'pr-weekly-mock-interview',
    title: 'Weekly Mock Interview habit',
    status: 'outstanding',
    summary: 'Future archetype example for deliberate interview practice.',
  },
  {
    id: 'pr-interview-preparation-module',
    title: 'Interview Preparation module',
    status: 'outstanding',
    summary: 'Long-term interview prep surface — history, weak topics, readiness.',
  },
  {
    id: 'pr-quick-workspace-evolution',
    title: 'Quick Workspace evolution',
    status: 'outstanding',
    summary:
      'One-panel Workspace model; hub shortcuts; remove permanent Aim-only Import/Manual coupling.',
  },
  {
    id: 'pr-manual-entry-hub',
    title: 'Manual Entry Hub',
    status: 'outstanding',
    summary:
      'Application-level hub: choose activity across archetypes; launch appropriate manual logger.',
  },
  {
    id: 'pr-import-hub',
    title: 'Import Hub',
    status: 'outstanding',
    summary:
      'Application-level hub: sources, integrations, history, failures, sync status.',
  },
  {
    id: 'pr-quick-log-habit-selector',
    title: 'Quick Log habit selector',
    status: 'outstanding',
    summary:
      'Default highest-priority Remaining; allow selecting another habit; keep DashboardHabitLogBridge.',
  },
  {
    id: 'pr-inline-import-launcher',
    title: 'Inline Import launcher',
    status: 'outstanding',
    summary:
      'Streamlined inline importer in Quick Workspace; full experience remains Import Hub.',
  },
  {
    id: 'pr-inline-manual-launcher',
    title: 'Inline Manual launcher',
    status: 'outstanding',
    summary:
      'Streamlined inline manual entry in Quick Workspace; full experience remains Manual Entry Hub.',
  },
  {
    id: 'pr-dashboard-workflow-ownership-cleanup',
    title: 'Dashboard workflow ownership cleanup',
    status: 'outstanding',
    summary:
      'Align code and routes to Dashboard → Quick Workspace → Workflow Hub → Implementation.',
  },
  {
    id: 'pr-global-search',
    title: 'Global Search',
    status: 'outstanding',
    summary: 'Shell search for habits, pages, features, actions, settings, docs, analytics, logs.',
  },
  {
    id: 'pr-command-search',
    title: 'Command Search',
    status: 'outstanding',
    summary:
      'Command palette invoking existing workflows; foundation for future AI interactions above deterministic contracts.',
  },
  {
    id: 'pr-ux-telemetry',
    title: 'UX telemetry (via search)',
    status: 'outstanding',
    summary:
      'Privacy-first search analytics to surface discoverability and IA weaknesses — informs redesign, not vanity metrics.',
  },
  {
    id: 'pr-dashboard-ownership-migration',
    title: 'Dashboard ownership migration',
    status: 'outstanding',
    summary:
      'Align surfaces to Focus / Context / Guidance / Quick Actions / Portfolio / Insights ownership map; Settings for persistent config.',
  },
  {
    id: 'pr-relocate-debug-panel',
    title: 'Relocate Dashboard expectation debug panel',
    status: 'outstanding',
    summary: 'Move development diagnostics out of GlobalDashboardView into Engine / Habit inspectors.',
  },
  {
    id: 'pr-closed-alpha-validation',
    title: 'Closed Alpha validation continuation',
    status: 'outstanding',
    summary: 'Execute remaining alpha-audit validation scenarios against ownership contracts.',
  },
  {
    id: 'pr-streak-start-date',
    title: 'Expose streak start dates on Platform Summary',
    status: 'blocked',
    summary:
      'Requires Consistency field exposure (currentStreakStartedOn) — presentation already refuses fabrication.',
  },
] as const

export const ENGINEERING_TIMELINE: readonly EngineeringTimelineEvent[] = [
  {
    id: 'tl-activity-archetypes',
    title: 'Activity Archetypes',
    era: 'Foundation',
    purpose: 'Archetype registry and adapters establish domain-specific evidence paths.',
    documentation: ['docs/activity-archetypes.md', 'docs/archetype-implementation.md'],
    architecturalDecisions: ['Adapters own evidence mapping; engines own evaluation'],
    followUpInitiatives: ['health-engine', 'consistency-engine'],
  },
  {
    id: 'tl-health-engine',
    title: 'Health Engine',
    era: 'Engines',
    purpose: 'Habit Health v2 becomes the authoritative health contract.',
    documentation: ['docs/architecture/system-specifications/habit-health.md'],
    followUpInitiatives: ['platform-summary'],
  },
  {
    id: 'tl-consistency-engine',
    title: 'Consistency Engine',
    era: 'Engines',
    purpose: 'Opportunity windows and canonical streaks unify lifestyle and Aim habits.',
    documentation: ['docs/architecture/system-specifications/consistency.md'],
    followUpInitiatives: ['opportunity-streaks', 'calendar-streak-hierarchy'],
  },
  {
    id: 'tl-platform-summary',
    title: 'Platform Summary',
    era: 'Composition',
    purpose: 'HabitPlatformSummary aggregates engine contracts for presentation consumers.',
    documentation: ['docs/architecture/experience-architecture/shared-platform-summary.md'],
    followUpInitiatives: ['shared-platform-summary'],
  },
  {
    id: 'tl-opportunity-streaks',
    title: 'Opportunity-Based Streaks',
    era: 'Semantics',
    purpose: 'Streak presentation prefers consistencyStreak opportunity units over Active-only days.',
    documentation: [
      'docs/architecture/experience-architecture/presentation-language-contract.md',
    ],
    followUpInitiatives: ['hierarchical-streak-semantics'],
  },
  {
    id: 'tl-logging-reliability',
    title: 'Logging Reliability',
    era: 'Evidence',
    purpose: 'performedAt / Habit Day / Outcome Logging stabilize temporal evidence.',
    documentation: ['docs/architecture/time-system.md'],
  },
  {
    id: 'tl-shared-presentation',
    title: 'Shared Presentation',
    era: 'Product Readiness',
    purpose: 'sharedPresentation becomes the single owner of labels shared by Dashboard and Overview.',
    documentation: [
      'docs/architecture/experience-architecture/shared-platform-summary.md',
    ],
    followUpInitiatives: ['developer-workspace'],
  },
  {
    id: 'tl-developer-workspace',
    title: 'Developer Workspace / Engineering Platform',
    era: 'Product Readiness',
    purpose: 'Permanent internal engineering surface — Catalog → Summary → Workspace.',
    documentation: [
      'docs/developer-workspace/engineering-platform.md',
      'docs/developer-workspace/engineering-pipeline-recommendation.md',
      'docs/developer-workspace/engineering-evolution-contract.md',
    ],
    followUpInitiatives: ['dashboard-experience-v2'],
    futureDependencies: ['engineering-pipeline-visualization'],
  },
  {
    id: 'tl-dashboard-experience-v2',
    title: 'Dashboard Experience Architecture v2',
    era: 'Product Experience',
    purpose:
      'Daily OS excellence on stable Platform Summary — Focus, Daily Context, Quick Workspace, Guidance, Workflow Hubs, Search.',
    documentation: [
      'docs/architecture/experience-architecture/dashboard-experience-architecture-v2.md',
      'docs/architecture/experience-architecture/ux-architecture-principles.md',
    ],
    architecturalDecisions: [
      'Dashboard owns daily execution (Focus)',
      'Daily Context owns operating context (not Settings SoT)',
      'Daily Guidance complements Focus; does not replace it',
      'Quick Workspace launches workflows; one panel expanded at a time',
      'Workflow Hubs own selection (Manual Entry Hub, Import Hub)',
      'Implementations own importers and manual loggers',
      'Import/Manual Aim deep-links are temporary stopgaps',
      'Exactly one Coaching Recommendation per habit (ownership rule)',
      'Execution Planning sits above Coaching (future)',
      'Global Search is navigation + commands + future AI entry',
      'UX telemetry informs IA; privacy-first',
      'Insights owns time-horizon reflection',
    ],
    followUpInitiatives: [
      'coaching-recommendation-ownership',
      'training-intent-investigation',
      'quick-workspace-evolution',
      'manual-entry-hub',
      'import-hub',
      'execution-planning-engine',
      'daily-guidance-layer',
      'global-search',
      'weekly-mock-interview-habit',
      'product-readiness-validation',
    ],
  },
] as const

export const ARCHITECTURE_DOC_LINKS: readonly ArchitectureDocLink[] = [
  {
    id: 'doc-health',
    title: 'Habit Health',
    path: 'docs/architecture/system-specifications/habit-health.md',
    category: 'Engine contracts',
    summary: 'Health engine ownership and result contract.',
    maturity: 'stable',
  },
  {
    id: 'doc-consistency',
    title: 'Consistency',
    path: 'docs/architecture/system-specifications/consistency.md',
    category: 'Engine contracts',
    summary: 'Opportunity windows, streaks, and vacation transparency.',
    maturity: 'stable',
  },
  {
    id: 'doc-presentation-language',
    title: 'Presentation Language Contract',
    path: 'docs/architecture/experience-architecture/presentation-language-contract.md',
    category: 'Presentation contracts',
    summary: 'What the product is allowed to say when presenting engine outputs.',
    maturity: 'active',
  },
  {
    id: 'doc-ux-architecture-principles',
    title: 'UX Architecture Principles',
    path: 'docs/architecture/experience-architecture/ux-architecture-principles.md',
    category: 'Presentation contracts',
    summary:
      'Daily-first design, global vs daily boundaries, hierarchy, and workflow before layout.',
    maturity: 'active',
  },
  {
    id: 'doc-dashboard-experience-v2',
    title: 'Dashboard Experience Architecture v2',
    path: 'docs/architecture/experience-architecture/dashboard-experience-architecture-v2.md',
    category: 'Presentation contracts',
    summary:
      'Daily OS: Focus + Context + Quick Workspace + Workflow Hubs + Guidance + Search. Phase 2 launchers partial; Hubs planned.',
    maturity: 'active',
  },
  {
    id: 'doc-coaching-recommendation-ownership',
    title: 'Coaching Recommendation Ownership',
    path: 'docs/architecture/experience-architecture/coaching-recommendation-ownership.md',
    category: 'Presentation contracts',
    summary: 'Exactly one authoritative Coaching Recommendation per habit.',
    maturity: 'active',
  },
  {
    id: 'doc-execution-planning',
    title: 'Execution Planning (future)',
    path: 'docs/architecture/experience-architecture/execution-planning.md',
    category: 'Engine contracts',
    summary: 'Future daily mission engine above Coaching — Must Do / Should Do / Nice To Have.',
    maturity: 'draft',
  },
  {
    id: 'doc-interview-preparation',
    title: 'Interview Preparation (future)',
    path: 'docs/architecture/experience-architecture/interview-preparation.md',
    category: 'Presentation contracts',
    summary: 'Weekly Mock Interview habit example + Interview Preparation module.',
    maturity: 'draft',
  },
  {
    id: 'doc-shared-platform-summary',
    title: 'Shared Platform Summary',
    path: 'docs/architecture/experience-architecture/shared-platform-summary.md',
    category: 'Presentation contracts',
    summary: 'sharedPresentation ownership for Dashboard + Overview.',
    maturity: 'active',
  },
  {
    id: 'doc-time-system',
    title: 'Time System',
    path: 'docs/architecture/time-system.md',
    category: 'Time system',
    summary: 'Habit Day, cutoffs, and temporal reference rules.',
    maturity: 'stable',
  },
  {
    id: 'doc-adapter-pattern',
    title: 'Archetype Implementation',
    path: 'docs/archetype-implementation.md',
    category: 'Adapter pattern',
    summary: 'How adapters feed engines without owning presentation.',
    maturity: 'active',
  },
  {
    id: 'doc-developer-console',
    title: 'Developer Console',
    path: 'docs/development/developer-console.md',
    category: 'Engineering tooling',
    summary: 'Long-term IA for internal engineering tooling.',
    maturity: 'active',
  },
  {
    id: 'doc-engineering-platform',
    title: 'Engineering Platform',
    path: 'docs/developer-workspace/engineering-platform.md',
    category: 'Engineering tooling',
    summary: 'Catalog → Summary → Workspace architecture.',
    maturity: 'active',
  },
  {
    id: 'doc-engineering-language',
    title: 'Engineering Language Contract',
    path: 'docs/developer-workspace/engineering-language-contract.md',
    category: 'Engineering tooling',
    summary: 'Canonical engineering vocabulary for the workspace.',
    maturity: 'active',
  },
  {
    id: 'doc-engineering-evolution',
    title: 'Engineering Evolution Contract',
    path: 'docs/developer-workspace/engineering-evolution-contract.md',
    category: 'Engineering tooling',
    summary:
      'How engineering work enters, lives in, and leaves the Engineering Platform.',
    maturity: 'active',
  },
  {
    id: 'doc-engineering-pipeline',
    title: 'Engineering Pipeline (future)',
    path: 'docs/developer-workspace/engineering-pipeline-recommendation.md',
    category: 'Engineering tooling',
    summary: 'Recommendation only — future visualization data sources.',
    maturity: 'draft',
  },
] as const

export const DEVELOPER_UTILITIES: readonly DeveloperUtility[] = [
  {
    id: 'developer-activity-day',
    title: 'Developer Activity Day form',
    kind: 'legacy',
    summary:
      'Still mounted on Aim habit settings in development for streak-gap filling. Long-term home is this workspace.',
    path: 'src/components/dev/DeveloperActivityDayForm.tsx',
    expectedPermanent: false,
  },
  {
    id: 'expectation-debug-panel',
    title: 'Dashboard Expectation Debug Panel',
    kind: 'migration-candidate',
    summary:
      'Development-only panel under GlobalDashboardView. Prefer Engine / Habit inspectors; relocate product-surface mounting when ready.',
    path: 'src/components/dashboard/DashboardExpectationDebugPanel.tsx',
    expectedPermanent: false,
  },
  {
    id: 'pipeline-integrity',
    title: 'Dashboard pipeline integrity logging',
    kind: 'temporary',
    summary: 'NODE_ENV development traces for Focus / Dashboard pipeline integrity.',
    path: 'src/lib/debug/',
    expectedPermanent: false,
  },
  {
    id: 'engine-inspector',
    title: 'Engine / Habit / Logging Inspectors',
    kind: 'experimental',
    summary: 'Already permanent Engineering Platform capabilities — consume Platform Summary.',
    path: 'src/components/developer-workspace/DeveloperInspectorPage.tsx',
    expectedPermanent: true,
  },
  {
    id: 'engineering-pipeline-viz',
    title: 'Engineering Pipeline visualization',
    kind: 'experimental',
    summary:
      'Not built. Engineering Summary should expose pipeline-ready metadata first (see recommendation).',
    path: 'docs/developer-workspace/engineering-pipeline-recommendation.md',
    expectedPermanent: true,
  },
] as const

export const KNOWN_ISSUE_SYSTEMS: readonly KnownIssueSystem[] = [
  'Consistency',
  'Platform Summary',
  'Presentation',
  'Logging',
  'Developer Tooling',
  'Documentation',
  'Architecture',
  'Product Readiness',
] as const

export const PRODUCT_READINESS_STATUS_ORDER: readonly ProductReadinessTaskStatus[] = [
  'done',
  'in_progress',
  'outstanding',
  'blocked',
] as const

/** Contract deep-links for inspectors — Catalog-owned paths. */
export const INSPECTOR_CONTRACT_LINKS = {
  health: {
    label: 'Habit Health Contract',
    path: 'docs/architecture/system-specifications/habit-health.md',
  },
  consistency: {
    label: 'Consistency Contract',
    path: 'docs/architecture/system-specifications/consistency.md',
  },
  platformSummary: {
    label: 'Shared Platform Summary',
    path: 'docs/architecture/experience-architecture/shared-platform-summary.md',
  },
  presentationLanguage: {
    label: 'Presentation Language Contract',
    path: 'docs/architecture/experience-architecture/presentation-language-contract.md',
  },
} as const
