# Roadmap: Similar Artists Graph Engine

## Overview

Build a multi-provider artist similarity graph engine and interactive viewer from the ground up. Start with monorepo infrastructure and the MusicBrainz identity anchor, then layer in all remaining providers with entity resolution and graph construction, then build the interactive force-directed viewer, and finally add controls, export, and polish features. Each phase delivers a verifiable capability that the next phase depends on.

## Milestones

- v1.0 MVP - Phases 1-7 (shipped 2026-03-18)
- v1.1 UX Polish & Data Completeness - Phases 8-10 (shipped 2026-05-02)
- ✅ **v1.2 Reliability & Modern UI Polish** - Phases 11-15 (completed 2026-05-03)
- ✅ **v1.3 Expansion Reliability & Diagnostics** - Phases 16-17 (completed 2026-05-03)
- ✅ **v1.4 Expansion Fluidity & Engine State Coherence** - Phase 18 (completed 2026-05-05)

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

<details>
<summary>v1.0 MVP (Phases 1-7) - SHIPPED 2026-03-18</summary>

- [x] **Phase 1: Engine Foundation** - Monorepo scaffold, core types, rate-limited request infrastructure, MusicBrainz provider, and caching layer (completed 2026-03-16)
- [x] **Phase 2: Multi-Provider Data Pipeline** - All remaining providers, cross-platform entity resolution, graph construction, and engine public API (completed 2026-03-16)
- [x] **Phase 3: Interactive Viewer** - Force-directed graph rendering, artist search, detail panel, click-to-expand, and dark-first UI (completed 2026-03-16)
- [x] **Phase 4: Controls, Export, and Polish** - Control panel, provider status dashboard, graph export, URL sharing, keyboard nav, and Next.js packaging (completed 2026-03-17)
- [x] **Phase 5: Fix Integration Wiring** - URL restore fix (SHAR-01), rate-limit cooldown dispatch (STAT-02), edge thickness by similarity (VIS-04) (completed 2026-03-17)
- [x] **Phase 6: Genre Coloring Pipeline** - Tags in ArtistNode, provider genre population, genre-based node coloring (VIS-03) (completed 2026-03-17)
- [x] **Phase 7: Visual Polish & Animations** - Entry bloom animations, ambient particle drift on edges, expansion ripple effect, cluster gravity layout mode (completed 2026-03-18)

</details>

### v1.1 UX Polish & Data Completeness (Shipped 2026-05-02)

- [x] **Phase 8: Engine Data Wiring** - Wire node limit slider to engine budget, fix hardcoded toast, store MusicBrainz external URLs in node metadata
- [x] **Phase 9: Graph Rendering & Controls** - Spatial arrow nav, larger labels, thinner genre outlines, particle toggle off by default, slider range update
- [x] **Phase 10: Panel Overhaul** - Manual panel collapse, minimized views for both panels, external links display in detail panel

### v1.2 Reliability & Modern UI Polish (Completed 2026-05-03)

- [x] **Phase 11: Provider Request Hardening** - Shared error model, timeout/abort handling, retry metadata, and request queue fixes (completed 2026-05-03)
- [x] **Phase 12: Browser Request Path Stabilization** - MusicBrainz search pacing, Deezer proxy failure handling, partial results, and stale-response prevention (completed 2026-05-03)
- [x] **Phase 13: Error Recovery UX** - Human-readable provider health, cooldowns, no-data states, and retry affordances (completed 2026-05-03)
- [x] **Phase 14: Modern UI Refresh** - Modern graph-first UI polish across search, panels, controls, graph chrome, loading, and responsive states (completed 2026-05-03)
- [x] **Phase 15: Rigorous Verification Harness** - Automated failure fixtures, viewer recovery tests, visual checks, UAT, and final quality gates (completed 2026-05-03)

### v1.3 Expansion Reliability & Diagnostics (Completed 2026-05-03)

- [x] **Phase 16: Expansion Failure Diagnostics** - Reproduce the detail-panel failure path, classify the true expansion failure reason, and replace the generic toast with actionable diagnostics (completed 2026-05-03)
- [x] **Phase 17: Expansion Eligibility & Repair** - Define and implement expandability policy for non-MBID/stale nodes so valid nodes expand and expected identity gaps do not fail opaquely (completed 2026-05-03)

### v1.4 Expansion Fluidity & Engine State Coherence (Completed 2026-05-05)

- [x] **Phase 18: Expansion Engine State Coherence** - Prevent stale URL/hash restore and StrictMode engine replacement races from pairing visible graph nodes with the wrong engine instance (completed 2026-05-05)

## Phase Details

<details>
<summary>v1.0 MVP Phase Details (Phases 1-7)</summary>

### Phase 1: Engine Foundation
**Goal**: A working monorepo with typed infrastructure where a developer can query MusicBrainz for an artist and get rate-limited, cached responses through the engine's provider interface
**Depends on**: Nothing (first phase)
**Requirements**: INFRA-01, INFRA-02, INFRA-03, INFRA-04, INFRA-05, PROV-01, PROV-02, RATE-01, RATE-02, RATE-03, RATE-04
**Success Criteria** (what must be TRUE):
  1. Running `pnpm build` from repo root successfully builds both engine (ESM+CJS) and viewer packages with zero TypeScript errors
  2. Running `pnpm test` executes Vitest suites in both packages
  3. Calling `searchArtist("Radiohead")` through the MusicBrainz provider returns artist data with an MBID, and a second identical call within TTL returns cached data without hitting the API
  4. Making rapid sequential requests to MusicBrainz automatically queues them at 1 req/s and retries with backoff on 429/503 responses
  5. When MusicBrainz is unreachable, the engine degrades gracefully with an error status rather than throwing unhandled exceptions
**Plans**: 2/2 complete

Plans:
- [x] 01-01: Monorepo scaffold and build pipeline
- [x] 01-02: Provider interface, rate-limited queue, cache, and MusicBrainz adapter

### Phase 2: Multi-Provider Data Pipeline
**Goal**: The engine fetches similarity data from 5+ providers, resolves artist identities across platforms using MBID as anchor, deduplicates results, and exposes a public API that returns a weighted graph of artist nodes and similarity edges
**Depends on**: Phase 1
**Requirements**: PROV-03, PROV-04, PROV-05, PROV-06, PROV-07, IDEN-01, IDEN-02, IDEN-03, GRPH-01, GRPH-02, GRPH-03, GRPH-04, GRPH-05, GRPH-06, PKG-01, PKG-02
**Success Criteria** (what must be TRUE):
  1. Calling `engine.explore("Radiohead")` returns a graph with artist nodes sourced from at least 3 providers, where the same artist appearing in multiple providers is represented as a single deduplicated node with merged metadata
  2. Each edge in the returned graph carries a fused similarity score plus per-provider attribution showing which sources contributed and their raw scores
  3. Calling `engine.expand(nodeId)` on any node in the graph adds new similar artists without duplicating existing nodes, and the total node count never exceeds the configured budget (default 150)
  4. Searching for an ambiguous artist name like "John Williams" correctly distinguishes between different artists via MBID resolution rather than silently merging them
  5. The engine package imports and runs correctly in both Node.js (`import { createEngine } from '@similar-artists-graph/engine'`) and browser environments without browser-only dependencies
**Plans**: 2/2 complete

Plans:
- [x] 02-01: Provider adapters (ListenBrainz, Last.fm, Deezer, TasteDive, Spotify) and entity resolution
- [x] 02-02: Graph builder, engine facade API, and packaging validation

### Phase 3: Interactive Viewer
**Goal**: Users can search for any artist and explore an interactive force-directed graph with click-to-expand, rich detail panels, and smooth performance at 200+ nodes
**Depends on**: Phase 2
**Requirements**: VIS-01, VIS-02, VIS-03, VIS-04, VIS-05, VIS-06, VIS-07, VIS-08, SRCH-01, SRCH-02, SRCH-03, DETL-01, DETL-02, DETL-03, DETL-04, DETL-05, DETL-06, UI-01, UI-02, UI-03, UI-04
**Success Criteria** (what must be TRUE):
  1. User types an artist name in the search bar, sees autocomplete suggestions with disambiguation, selects one, and a force-directed graph renders within seconds showing the artist and their similar artists
  2. Clicking any node in the graph expands it to show that artist's similar artists, with new nodes blooming outward in an animated expansion
  3. Clicking a node opens a slide-in detail panel showing the artist's name, image, genres, cross-platform listener/fan counts, external links (Spotify, Last.fm, Deezer, etc.), similarity score to seed, and list of connected artists
  4. The graph renders at 200+ nodes without noticeable lag, with zoom, pan, and drag interactions all responsive on a standard laptop
  5. Nodes are sized by popularity and colored by genre cluster, edges vary in thickness/opacity by similarity strength, and the overall UI is dark-first with minimal chrome
**Plans**: 5/5 complete

Plans:
- [x] 03-01-PLAN.md -- Dependencies, types, Zustand store, utilities, dark theme CSS, and test infrastructure
- [x] 03-02-PLAN.md -- SearchBar with autocomplete and GraphCanvas with force-directed rendering
- [x] 03-03-PLAN.md -- DetailPanel, App wiring, expansion coordination, and visual verification

### Phase 4: Controls, Export, and Polish
**Goal**: Users have full control over the graph exploration experience with provider toggles, depth/limit controls, data export, shareable URLs, keyboard navigation, and the viewer is packaged for Next.js consumption
**Depends on**: Phase 3
**Requirements**: CTRL-01, CTRL-02, CTRL-03, CTRL-04, CTRL-05, CTRL-06, STAT-01, STAT-02, STAT-03, EXPT-01, EXPT-02, SHAR-01, SHAR-02, PKG-03, PKG-04
**Success Criteria** (what must be TRUE):
  1. User can toggle individual providers on/off and the graph re-renders showing only data from enabled providers; depth slider and node limit slider constrain graph expansion in real time
  2. Provider status indicators show each provider's current state (active, rate-limited, erroring) with rate limit remaining counts, and visual feedback appears during multi-provider fetching
  3. User can export the current graph as JSON (re-importable) or GEXF (opens in Gephi), and the "Reset graph" button clears everything back to the search state
  4. The current graph state (seed artist, depth, provider config) is encoded in the URL so copying and sharing the URL reproduces the same graph; keyboard navigation (Tab/arrows through nodes, Enter to expand, Escape to deselect, "/" to focus search) works throughout
  5. Viewer graph component is importable into a Next.js app via `next/dynamic` with `{ ssr: false }` and individual viewer components are exportable for composition in external projects
**Plans**: 3/3 complete

Plans:
- [x] 04-01-PLAN.md -- State layer, utility functions (filtering, export, URL, keyboard nav), and unit tests
- [x] 04-02-PLAN.md -- ControlPanel sidebar, ShortcutOverlay, GraphCanvas extensions (filtering, radial layout, keyboard nav), and visual verification
- [x] 04-03-PLAN.md -- Barrel exports, Vite library build, Next.js packaging, and SSR safety audit

### Phase 5: Fix Integration Wiring
**Goal**: Fix three integration bugs that prevent URL sharing, rate-limit countdown display, and edge thickness from working correctly
**Depends on**: Phase 4
**Requirements**: SHAR-01, STAT-02, VIS-04
**Gap Closure:** Closes gaps from v1.0 milestone audit
**Success Criteria** (what must be TRUE):
  1. Copying a graph URL and pasting it in a new tab restores the same seed artist and graph state
  2. When a provider hits a rate limit, the ControlPanel shows a countdown timer until the cooldown expires
  3. Edges between highly similar artists are visibly thicker than edges between weakly similar artists
**Plans**: 2/2 complete

Plans:
- [x] 05-01-PLAN.md -- Engine exploreByMbid method and useUrlState restore fix (SHAR-01)
- [x] 05-02-PLAN.md -- Rate-limit cooldown dispatch and edge thickness scaling (STAT-02, VIS-04)

### Phase 6: Genre Coloring Pipeline
**Goal**: Nodes are colored by genre cluster using real tag data from providers, replacing the current monochrome fallback
**Depends on**: Phase 5
**Requirements**: VIS-03
**Gap Closure:** Closes gaps from v1.0 milestone audit
**Success Criteria** (what must be TRUE):
  1. ArtistNode type includes tags field populated by MusicBrainz (and other providers where available)
  2. Graph nodes display distinct colors based on genre cluster, using the existing genreColor() utility
  3. Artists in the same genre family (e.g., rock, electronic, jazz) share similar colors
**Plans**: 2/2 complete

Plans:
- [x] 06-01-PLAN.md -- Engine type chain tags field + MusicBrainz tag enrichment step
- [x] 06-02-PLAN.md -- HSL hash genreColor, neon ring rendering, DetailPanel genre badges

### Phase 7: Visual Polish & Animations
**Goal**: Graph interactions feel alive with entry animations, ambient particle drift, expansion ripples, and a genre-clustered layout mode
**Depends on**: Phase 6
**Requirements**: None (new visual enhancements)
**Gap Closure:** Closes gaps from Phase 7 UAT
**Success Criteria** (what must be TRUE):
  1. New nodes bloom outward from the expanded node with a scale-up animation (~400ms); new edges grow from source to target
  2. Tiny particles drift along edge paths at uniform speed -- all particles move at the same pace
  3. Expanding a node sends a visible ripple ring outward that fades over ~600ms
  4. A "cluster" layout mode groups nodes by genre family using custom d3 force attractors, togglable alongside force/radial
  5. Nodes settle into a stable layout and do not wiggle after the force simulation cools
  6. Double-clicking a node highlights both connecting edges AND neighbor node circles
  7. Arrow keys cycle through connected neighbors when a node is selected, syncing the detail panel
**Plans**: 4/4 complete

Plans:
- [x] 07-01-PLAN.md -- Dependencies, types, store extensions, animation math utilities, and tests
- [x] 07-02-PLAN.md -- GraphCanvas animations (bloom, edge grow, particles, ripple), cluster layout, progressive labels, ControlPanel cluster button
- [x] 07-03-PLAN.md -- Gap closure: node wiggle fix, particle size/speed uniformity, neighbor highlight rings
- [x] 07-04-PLAN.md -- Gap closure: arrow key topology navigation with detail panel sync

</details>

### Phase 8: Engine Data Wiring
**Goal**: The engine correctly enforces the user's chosen node budget and exposes all available external URLs from MusicBrainz relations, so downstream viewer features have accurate data to display
**Depends on**: Phase 7
**Requirements**: BUDG-02, BUDG-03, LINK-01
**Success Criteria** (what must be TRUE):
  1. Changing the node limit slider value and triggering a new exploration results in the engine returning at most that many nodes (not the hardcoded 150 default)
  2. Toast notifications about node limits display the actual configured limit value, not a hardcoded "150"
  3. After exploring an artist, ArtistNode metadata contains external URLs (Spotify, Deezer, YouTube, ListenBrainz, etc.) extracted from MusicBrainz relation data
**Plans**: 1/1 complete

Plans:
- [x] 08-01-PLAN.md -- Engine externalUrls type+enrichment, viewer nodeLimit wiring, toast fixes, ForceNode externalUrls passthrough

### Phase 9: Graph Rendering & Controls
**Goal**: The graph canvas renders with improved visual clarity (larger labels, thinner genre outlines) and users have spatial arrow navigation plus particle animation controls
**Depends on**: Phase 8
**Requirements**: BUDG-01, NAV-01, VIS-01, VIS-02, ANIM-01, ANIM-02
**Success Criteria** (what must be TRUE):
  1. The node limit slider range spans 64 to 512 (replacing the previous 10-200 range)
  2. Pressing arrow keys navigates to the nearest visible node in that direction regardless of whether a node is selected or the detail panel is open (spatial mode always, no topology-only mode)
  3. Artist name labels on nodes are visibly larger than before with text remaining legible and properly scaled at all zoom levels
  4. Genre outline rings around nodes are thin and subtle (reduced lineWidth and no/minimal shadow glow) compared to the previous thick neon rings
  5. Particle animation is off when the graph first loads; a toggle in the control panel turns particles on or off at any time
**Plans:** 1 plan

Plans:
- [x] 09-01-PLAN.md — Store, controls, and canvas rendering overhaul (BUDG-01, NAV-01, VIS-01, VIS-02, ANIM-01, ANIM-02)

### Phase 10: Panel Overhaul
**Goal**: Both side panels have manual collapse/expand controls with useful minimized states, and the detail panel surfaces all external links from engine metadata
**Depends on**: Phase 8
**Requirements**: LINK-02, PANL-01, PANL-02, PANL-03, PANL-04
**Success Criteria** (what must be TRUE):
  1. The left control panel collapses only when the user clicks the (x) button, not on a timer or mouse-leave event; it stays collapsed until manually reopened
  2. When the left panel is collapsed, a minimized view (icon or tab) remains visible so the user can reopen it
  3. The right detail panel has a minimized view with an icon to reopen it; when minimized with no artist selected, it shows node count and a scrollable artist list
  4. When an artist is selected and the right panel is open, all available external links (Spotify, Deezer, YouTube, ListenBrainz, MusicBrainz, etc.) from the engine metadata are displayed as clickable icons or links
**Plans**: 2/2 complete

Plans:
- [x] 10-01: Left panel manual toggle with minimized tab, remove auto-collapse timer
- [x] 10-02: Right panel minimized view, summary content, external links rendering from metadata

### Phase 11: Provider Request Hardening
**Goal**: Provider calls share a reliable request/error layer that classifies expected failures, honors provider retry metadata, and prevents raw fetch/JSON failures from escaping into search or graph expansion
**Depends on**: Phase 10
**Requirements**: REL-01, REL-02
**Success Criteria** (what must be TRUE):
  1. Every provider request path classifies 401, 404, 429, 503, malformed JSON, timeout, abort, CORS/browser network failure, and unknown network failure into typed provider errors without unhandled exceptions
  2. Rate-limit retries use provider-supplied cooldowns when present: `Retry-After` for HTTP 429/503 and `X-RateLimit-Reset-In` for ListenBrainz
  3. `RequestQueue` waits for retry metadata before exponential backoff fallback and exposes enough structured status for the viewer to show real cooldowns
  4. Provider tests cover retry-after parsing, timeout/abort, parse failure, non-OK `Response.ok` handling, and circuit-open recovery
**Plans**: 1/1 complete

Plans:
- [x] 11-01-PLAN.md -- Shared request utility, ProviderError extensions, retry metadata, timeout/abort, and provider tests

### Phase 12: Browser Request Path Stabilization
**Goal**: Search and expansion avoid the most common live API request failures by using conservative request pacing, stable browser/proxy routing, partial results, and stale-response guards
**Depends on**: Phase 11
**Requirements**: REL-03, REL-04, REL-05, REL-06
**Success Criteria** (what must be TRUE):
  1. `SearchBar` MusicBrainz autocomplete uses the same conservative 1 request/sec policy and meaningful User-Agent configuration as the engine provider
  2. Deezer browser calls either use the configured `/deezer-proxy` path or return a clear provider-unavailable state when the proxy/browser policy blocks the request
  3. Search and expansion return useful partial graphs when one provider fails or returns no data, with empty-provider data separated from provider failures
  4. Rapid typing or repeated expansion cannot let a stale response overwrite newer query or graph state
**Plans**: 1/1 complete

Plans:
- [x] 12-01-PLAN.md -- Search pacing, Deezer/proxy fallback, partial result handling, and stale-response prevention

### Phase 13: Error Recovery UX
**Goal**: Users understand provider health and can recover from request failures without losing graph context
**Depends on**: Phase 12
**Requirements**: ERR-01, ERR-02, ERR-03, ERR-04, ERR-05
**Success Criteria** (what must be TRUE):
  1. Toasts and inline states use human-readable messages instead of raw error kinds like `RateLimitError`
  2. Provider UI distinguishes fetching, active, no-data, rate-limited, erroring, disabled, and recovered states
  3. Rate-limit countdowns use structured provider cooldowns when present and only fall back to a default when no provider metadata exists
  4. Failed search or expansion can be retried from the UI without resetting the entire graph
  5. Graph context stays visible during partial-results, error, and retry states
**Plans**: 1/1 complete

Plans:
- [x] 13-01-PLAN.md -- Provider health model, readable messages, cooldown UI, no-data states, and retry actions

### Phase 14: Modern UI Refresh
**Goal**: The viewer feels current, focused, and polished while preserving the graph as the primary interface
**Depends on**: Phase 13
**Requirements**: UI12-01, UI12-02, UI12-03, UI12-04, UI12-05, UI12-06
**Success Criteria** (what must be TRUE):
  1. Search, controls, detail/minimized panels, graph status chrome, and action buttons share cohesive spacing, typography, iconography, and state styling
  2. Controls are scan-friendly and compact without nested cards, oversized explanatory text, or text clipped inside buttons/panels
  3. Desktop and narrow viewport layouts avoid overlap between search, panels, graph canvas, provider status, and minimized tabs
  4. Primary actions, selected/focused nodes, loading, disabled, provider health, and error/recovery states are visually distinct and keyboard-accessible
  5. Empty, loading, partial-results, and error states look intentional and preserve graph context
**Plans**: 1/1 complete

Plans:
- [x] 14-01-PLAN.md -- Visual system, responsive layout, component polish, accessibility states, and UI verification

### Phase 15: Rigorous Verification Harness
**Goal**: The milestone closes with automated and manual evidence that API failures, UI recovery, visual layout, and production build quality are covered
**Depends on**: Phase 14
**Requirements**: QA-01, QA-02, QA-03, QA-04, QA-05
**Success Criteria** (what must be TRUE):
  1. Engine tests cover provider error classification, retry/cooldown parsing, timeout/abort, parse errors, no-data, and circuit breaker behavior
  2. Viewer tests cover search failure, expansion failure, partial warnings, retry actions, provider health, and stale-response prevention
  3. Visual/layout verification covers desktop and narrow viewport states for normal, loading, empty, partial-results, error, and recovery paths
  4. `pnpm test`, `pnpm typecheck`, `pnpm build`, and `git diff --check` pass before milestone completion
  5. A v1.2 UAT artifact records the happy path and the provider-failure paths exercised
**Plans**: 1/1 complete

Plans:
- [x] 15-01-PLAN.md -- Test fixtures, viewer recovery coverage, visual checks, UAT, and final quality gates

### Phase 16: Expansion Failure Diagnostics
**Goal**: The app can explain why detail-panel expansion shows `Expansion failed. Try again.` and can distinguish invalid node identity, stale engine graph state, provider failure, and unexpected exceptions
**Depends on**: Phase 15
**Requirements**: EXP-01, EXP-02, EXP-03, EXP-04
**Success Criteria** (what must be TRUE):
  1. A deterministic test or fixture reproduces the current detail-panel failure path that maps every failed `engine.expand(selectedNode.mbid)` call to `Expansion failed. Try again.`
  2. Expansion errors are classified into actionable categories, including invalid/non-UUID node ID, selected node missing from the engine graph, provider failure, and unexpected thrown exception
  3. DetailPanel and GraphCanvas use shared expansion failure message mapping so the same root cause produces the same user-facing explanation
  4. Maintainer-facing diagnostics include the selected node ID, artist name, MBID validity, and engine graph membership/staleness where available
**Plans**: 1/1 complete

Plans:
- [x] 16-01-PLAN.md -- Expansion failure reproduction, classification, shared messaging, and diagnostic coverage

### Phase 17: Expansion Eligibility & Repair
**Goal**: Expansion actions are only offered for nodes that can actually expand, or non-MBID provider nodes are resolved to canonical MBIDs before expansion
**Depends on**: Phase 16
**Requirements**: EXP-05, EXP-06, EXP-07, EXP-08, EXP-09, EXP-10
**Success Criteria** (what must be TRUE):
  1. Non-UUID graph nodes, including Last.fm fallback name IDs, are resolved, marked non-expandable, or excluded from expandable graph state according to an explicit policy
  2. Detail-panel Expand is disabled or informational for known non-expandable/stale nodes rather than triggering the generic failure toast
  3. Valid MBID nodes that exist in the engine graph expand successfully from DetailPanel and GraphCanvas after provider and node-limit setting changes
  4. Reset, new search, or engine replacement clears or guards stale selections so expansion cannot target the wrong graph silently
  5. Tests cover invalid node IDs, Last.fm missing-MBID fallback, stale engine membership, provider failures, and successful expansion from both entry points
**Plans**: 1/1 complete

Plans:
- [x] 17-01-PLAN.md -- Expandability policy, non-MBID handling, stale-state guards, and regression tests

### Phase 18: Expansion Engine State Coherence
**Goal**: Visible graph nodes and the live engine instance remain coherent after URL restore, reload, React StrictMode initialization, and engine replacement, so valid nodes expand smoothly without stale-engine failure.
**Depends on**: Phase 17
**Requirements**: FLUID-01, FLUID-02, FLUID-03, FLUID-04, FLUID-05
**Success Criteria** (what must be TRUE):
  1. URL/hash restore checks that the resolving engine is still the current store engine before writing graph state.
  2. Default app engine initialization is idempotent when an engine already exists, preventing unnecessary StrictMode replacement.
  3. Reloading or opening a shared graph URL cannot leave visible nodes attached to a different engine's internal graph.
  4. DetailPanel and GraphCanvas expansion diagnostics still distinguish invalid IDs, stale graph membership, provider failures, and unexpected exceptions without the generic failure toast.
  5. Tests cover stale URL restore suppression plus the existing expansion diagnostic paths.
**Plans**: 1/1 complete

Plans:
- [x] 18-01-PLAN.md -- URL restore stale-engine guard, idempotent initialization, and expansion regression coverage

## Progress

**Execution Order:**
Phases execute in numeric order: 1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 7 -> 8 -> 9 -> 10 -> 11 -> 12 -> 13 -> 14 -> 15 -> 16 -> 17 -> 18

| Phase | Milestone | Plans Complete | Status | Completed |
|-------|-----------|----------------|--------|-----------|
| 1. Engine Foundation | v1.0 | 2/2 | Complete | 2026-03-16 |
| 2. Multi-Provider Data Pipeline | v1.0 | 2/2 | Complete | 2026-03-16 |
| 3. Interactive Viewer | v1.0 | 5/5 | Complete | 2026-03-16 |
| 4. Controls, Export, and Polish | v1.0 | 3/3 | Complete | 2026-03-17 |
| 5. Fix Integration Wiring | v1.0 | 2/2 | Complete | 2026-03-17 |
| 6. Genre Coloring Pipeline | v1.0 | 2/2 | Complete | 2026-03-17 |
| 7. Visual Polish & Animations | v1.0 | 4/4 | Complete | 2026-03-18 |
| 8. Engine Data Wiring | v1.1 | 1/1 | Complete | 2026-03-20 |
| 9. Graph Rendering & Controls | v1.1 | 1/1 | Complete | 2026-04-13 |
| 10. Panel Overhaul | v1.1 | 2/2 | Complete | 2026-05-02 |
| 11. Provider Request Hardening | v1.2 | 1/1 | Complete | 2026-05-03 |
| 12. Browser Request Path Stabilization | v1.2 | 1/1 | Complete | 2026-05-03 |
| 13. Error Recovery UX | v1.2 | 1/1 | Complete | 2026-05-03 |
| 14. Modern UI Refresh | v1.2 | 1/1 | Complete | 2026-05-03 |
| 15. Rigorous Verification Harness | v1.2 | 1/1 | Complete | 2026-05-03 |
| 16. Expansion Failure Diagnostics | v1.3 | 1/1 | Complete | 2026-05-03 |
| 17. Expansion Eligibility & Repair | v1.3 | 1/1 | Complete | 2026-05-03 |
| 18. Expansion Engine State Coherence | v1.4 | 1/1 | Complete | 2026-05-05 |
