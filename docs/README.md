# HabitSync Documentation

**The project's permanent memory.** Start here — not in chat history.

The [Documentation Browser](./developer-workspace/documentation-browser.md) (when built) will be the primary in-app interface. Until then, use this index. The [Project Snapshot](./generated/project-snapshot.md) is a **generated** context export — derived, not a source of truth.

**Navigation report:** [documentation-navigation-report-2026-07-30.md](./development/documentation-navigation-report-2026-07-30.md)

---

## Canonical AI onboarding path

For a newly initialized AI contributor (or human supervising one):

0. **Repository Reconstruction** — read the latest Repomix; treat it as the authoritative repository snapshot; reconstruct understanding from repository evidence before engineering work. Procedure: [AI_WORKFLOW.md §1](./ai/AI_WORKFLOW.md#1-repository-reconstruction)  
1. **[AI Workspace](./ai/README.md)** — obligations, session procedure, handoff, orientation pointers  
2. **[AI Onboarding](./developer-workspace/ai-onboarding.md)** — product / architecture orientation  
3. **[Developer Onboarding Package](./project/developer-onboarding-package.md)** — implementation-status depth (before coding sprints)  
4. Task authorities as needed: [roadmap](./project/roadmap.md) · [architecture](./architecture/README.md) · [ADRs](./architecture/design-decisions.md)

AI documentation precedence (Contract → Workflow → detailed policies): see [development/README.md](./development/README.md#ai-documentation-precedence).

---

## Quick start

| I want to… | Go to |
|------------|-------|
| Understand what HabitSync is | [project/overview.md](./project/overview.md) |
| Read engineering culture | [project/constitution.md](./project/constitution.md) (Project Constitution) |
| How we evolve the product | [project/development-philosophy.md](./project/development-philosophy.md) (Evidence-Driven Product Development) |
| See current priorities | [project/roadmap.md](./project/roadmap.md) |
| Explore future product ideas | [future/README.md](./future/README.md) |
| Onboard a new AI agent conversation | **[ai/README.md](./ai/README.md)** (AI Workspace entry) → [ai-onboarding.md](./developer-workspace/ai-onboarding.md) |
| Load generated context snapshot (derived) | [generated/project-snapshot.md](./generated/project-snapshot.md) — prefer roadmap + AI Workspace for current state |
| Navigate systems | [architecture/README.md](./architecture/README.md) · [system specifications](./architecture/system-specifications/README.md) · [system audits](./architecture/system-audits/README.md) |
| Closed Alpha validation contract | [validation/alpha-audit.md](./validation/alpha-audit.md) |
| Learn how we develop | [development/README.md](./development/README.md) |
| Read living product state | [project-context.md](../project-context.md) |

---

## Documentation layers

```
Layer 1  project/              Vision, mission, constitution, development philosophy, roadmap
Layer 2  architecture/         Systems map, ADRs, system specifications, subsystem links
Layer 3  development/          Workflow, standards, AI loop
         developer-workspace/  Roadmap UI, doc browser, history, snapshot (5 modules)
         ai/                   AI Workspace — obligations, procedure, handoff (orientation layer)
Layer 4  generated/            roadmap.json, project-snapshot (generated)
         validation/           Closed Alpha validation + product-readiness investigations
Future   future/               Exploratory product vision — not committed architecture
```

**Future Vision:** Ideas and long-term direction that are validated but not yet architecture live in [future/README.md](./future/README.md). Documents there remain exploratory until promoted into `architecture/` through dogfooding and EDR review.

---

## Developer Workspace (internal)

Five modules only: [developer-workspace/README.md](./developer-workspace/README.md)

| Module | Doc |
|--------|-----|
| Roadmap | [project/roadmap.md](./project/roadmap.md) |
| Documentation Browser | [documentation-browser.md](./developer-workspace/documentation-browser.md) |
| Architecture | [architecture/README.md](./architecture/README.md) |
| Development History | [development-history/README.md](./developer-workspace/development-history/README.md) |
| Project Snapshot Export | [project-snapshot-export.md](./developer-workspace/project-snapshot-export.md) |

Historical knowledge (journal, weekly, monthly, changelog) lives under **Development History** — not as separate top-level systems.

---

## Topic indexes

| Topic | Index |
|-------|-------|
| Archetypes | [topics/archetypes.md](./topics/archetypes.md) |
| Coaching | [topics/coaching.md](./topics/coaching.md) |
| Metrics | [topics/metrics.md](./topics/metrics.md) |
| Analytics | [topics/analytics.md](./topics/analytics.md) |
| Health | [topics/health.md](./topics/health.md) |
| Performance | [topics/performance.md](./topics/performance.md) |
| Skill | [topics/skill.md](./topics/skill.md) |
| Parent / Child Habits | [topics/parent-child-habits.md](./topics/parent-child-habits.md) |

---

## Future vision (exploratory)

Product ideas not yet promoted to architecture: [future/README.md](./future/README.md)

Household, Friends, deployment stages, achievements philosophy, and design-session topics. **Not implementation specifications.**

---

## Subsystem docs (preserved)

Deep-dive documents remain in `docs/` root. The [architecture README](./architecture/README.md) indexes all of them.

**Do not duplicate** subsystem content in new files — link instead.

---

## Updating documentation

Governance: [development/documentation-governance.md](./development/documentation-governance.md)

AI model selection by risk: [development/ai-development-workflow.md](./development/ai-development-workflow.md)

Canonical development lifecycle + Documentation Audit: [development/development-workflow.md](./development/development-workflow.md)

AI session procedure + workflow improvement status: [ai/AI_WORKFLOW.md](./ai/AI_WORKFLOW.md)

**Closing check for every significant change:** Does this change make any other documentation inaccurate?

When a milestone ships (see [development/ai-workflow.md](./development/ai-workflow.md)):

1. Subsystem doc (if behavior changed)
2. [project/roadmap.md](./project/roadmap.md) + sync [generated roadmap data](./generated/roadmap.json)
3. Append [Development History](./developer-workspace/development-history/README.md) (journal)
4. [development/changelog.md](./development/changelog.md) if notable ship
5. Weekly/monthly summary when period closes
6. Regenerate [project-snapshot.md](./generated/project-snapshot.md) (when tooling exists)

See [development/standards.md](./development/standards.md).

---

## Legacy / investigations

| Doc | Note |
|-----|------|
| [roadmap-monday.md](./roadmap-monday.md) | Superseded by Alpha roadmap — retained for history |
| [engineering-assistant-workflow.md](./engineering-assistant-workflow.md) | Detailed session policy — **still active**; cited by [AI Workspace](./ai/README.md). Not superseded — see [AI documentation precedence](./development/README.md#ai-documentation-precedence) |
| [developer-workspace/project-memory.md](./developer-workspace/project-memory.md) | Deprecated — see Development History |
| [database-context.md](../database-context.md) | ⚠ Stale — use migrations + database.types.ts |

---

## Relationship to code

- **Docs** = intent, decisions, roadmap
- **Code** = current behavior
- **Tests** = regression contracts
- **Development History** = compressed session knowledge

When docs and code disagree, investigate — then update docs or fix code deliberately.
