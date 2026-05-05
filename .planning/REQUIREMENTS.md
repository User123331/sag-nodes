# Requirements: Similar Artists Graph Engine

**Defined:** 2026-05-03
**Core Value:** Anyone can type an artist name and instantly explore their relational neighborhood as a rich, interactive graph with cross-platform metadata depth.

## v1.4 Requirements

Requirements for Expansion Fluidity & Engine State Coherence milestone. This is a single-phase bug-fix milestone.

### Expansion Fluidity

- [x] **FLUID-01**: User can reload or open a shared graph URL and expand visible valid-MBID nodes without the graph being paired with a stale or empty engine instance.
- [x] **FLUID-02**: URL/hash restore ignores results from superseded engine instances so old async responses cannot overwrite graph state for the current engine.
- [x] **FLUID-03**: App-level default engine initialization is idempotent when an engine already exists, including React StrictMode development double effects.
- [x] **FLUID-04**: User sees no generic `Expansion failed. Try again.` path for valid visible nodes caused by engine-instance mismatch.
- [x] **FLUID-05**: Automated regression coverage proves stale URL restore results are ignored and existing detail-panel expansion diagnostics still pass.

## v1.3 Requirements

Requirements for Expansion Reliability & Diagnostics milestone. Each maps to roadmap phases.

### Expansion Diagnostics

- [x] **EXP-01**: Maintainer can reproduce the detail-panel `Expansion failed. Try again.` path with deterministic tests or fixtures and identify whether the failure came from invalid node identity, stale engine graph state, provider failure, or an unexpected exception.
- [x] **EXP-02**: User sees a human-readable expansion failure reason instead of the generic detail-panel failure toast when expansion cannot proceed.
- [x] **EXP-03**: Expansion diagnostics preserve actionable details for maintainers, including selected node ID, artist name, MBID validity, engine graph membership/staleness, and provider error category when available.
- [x] **EXP-04**: DetailPanel and GraphCanvas share expansion error classification and user-facing message mapping so the same failure has the same explanation across entry points.

### Expansion Eligibility

- [x] **EXP-05**: Viewer can determine whether a selected node is expandable before enabling the Expand action, including nodes with non-UUID IDs and nodes absent from the current engine graph.
- [x] **EXP-06**: Non-expandable nodes show a disabled or informational state, or are resolved to a canonical MBID before expansion, so expected identity gaps do not produce the generic failure toast.
- [x] **EXP-07**: Last.fm and other provider similarity nodes without canonical MBIDs are resolved, marked non-expandable, or excluded from expandable graph state according to an explicit policy.

### Expansion State Consistency

- [x] **EXP-08**: Valid MBID nodes that exist in the engine graph expand successfully from the detail panel after node limit and provider setting changes.
- [x] **EXP-09**: Stale selections after reset, new search, or engine replacement cannot call expansion against the wrong graph without a clear stale-state response.
- [x] **EXP-10**: Automated tests cover invalid node ID, Last.fm missing-MBID fallback, stale engine membership, provider expansion failure, and successful detail-panel and graph-canvas expansion.

## v1.2 Requirements

Requirements for Reliability & Modern UI Polish milestone. Each maps to roadmap phases.

### Request Reliability

- [x] **REL-01**: User can search and expand artists without unhandled exceptions when a provider returns 401, 404, 429, 503, malformed JSON, timeout, abort, CORS, or network failure.
- [x] **REL-02**: User waits through provider cooldowns based on real provider metadata when available, including `Retry-After` and ListenBrainz `X-RateLimit-Reset-In`.
- [x] **REL-03**: User can keep exploring partial graph results when one or more providers fail, are rate-limited, or return no data.
- [x] **REL-04**: User search requests to MusicBrainz respect the official 1 request/sec limit and meaningful User-Agent expectation.
- [x] **REL-05**: User browser sessions route Deezer requests through the configured proxy when needed and show explicit provider-unavailable feedback when proxy/browser policy blocks the request.
- [x] **REL-06**: User-triggered searches and expansions can be cancelled or superseded without stale responses overwriting newer graph state.

### Error Experience

- [x] **ERR-01**: User sees human-readable provider error messages instead of raw error kinds such as `RateLimitError` or generic graph failures.
- [x] **ERR-02**: User can see provider health for fetching, active, no-data, rate-limited, erroring, disabled, and recovered states.
- [x] **ERR-03**: User can retry failed search or expansion work from the UI without resetting the entire graph.
- [x] **ERR-04**: User can distinguish empty provider data from true provider failure.
- [x] **ERR-05**: User receives rate-limit countdowns that match provider cooldown data instead of a hardcoded 30 second fallback when better data exists.

### Modern UI

- [x] **UI12-01**: User sees a cleaner, modern graph-first interface with cohesive spacing, typography, iconography, and status surfaces across search, graph, controls, and detail panels.
- [x] **UI12-02**: User can scan and operate controls quickly without panel content crowding, nested cards, or oversized explanatory text.
- [x] **UI12-03**: User can use the app at desktop and narrow viewport sizes without text overlap, clipped controls, or incoherent panel stacking.
- [x] **UI12-04**: User can identify primary actions, provider states, selected node, focused node, loading, and disabled states through accessible visual treatment.
- [x] **UI12-05**: User sees polished empty, loading, partial-results, error, and recovery states that preserve graph context.
- [x] **UI12-06**: User can navigate core UI controls with keyboard focus states that are visible and consistent.

### Quality Gates

- [x] **QA-01**: Maintainer can run automated provider/request tests covering retries, cooldown parsing, timeout/abort, parse errors, no-data, and circuit breaker behavior.
- [x] **QA-02**: Maintainer can run viewer tests covering search failure, expansion failure, partial warnings, retry, provider health, and stale-response prevention.
- [x] **QA-03**: Maintainer can run visual/layout verification for modern UI states at desktop and narrow viewport sizes.
- [x] **QA-04**: Maintainer can run `pnpm test`, `pnpm typecheck`, `pnpm build`, and `git diff --check` successfully before marking the milestone complete.
- [x] **QA-05**: Maintainer can inspect a milestone UAT artifact proving the main happy path and provider-failure paths were exercised.

## v1.1 Requirements (Complete)

Requirements for UX Polish & Data Completeness milestone.

### Node Budget

- [x] **BUDG-01**: Node limit slider range is 64-512 (was 10-200)
- [x] **BUDG-02**: Node limit slider value propagates to engine GraphBuilder maxNodes (not just client-side filtering)
- [x] **BUDG-03**: Node limit toast notification shows actual configured limit, not hardcoded 150

### Navigation

- [x] **NAV-01**: Arrow key navigation uses spatial/directional mode in both main view and detail panel view (no topology-only mode when panel open)

### External Links

- [x] **LINK-01**: Engine stores MusicBrainz external URLs (Spotify, Deezer, YouTube, ListenBrainz, etc.) in ArtistNode metadata
- [x] **LINK-02**: Detail panel renders all available external links from stored metadata

### Visual Tuning

- [x] **VIS-01**: Artist label font size 2x larger, adaptive zoom scaling preserved
- [x] **VIS-02**: Genre outline reduced to thin border (smaller lineWidth, reduced/no shadow glow)

### Panel Behavior

- [x] **PANL-01**: Left panel (ControlPanel) uses manual toggle instead of auto-collapse timer
- [x] **PANL-02**: Left panel retains minimized view when collapsed
- [x] **PANL-03**: Right panel has minimized view with icon to reopen
- [x] **PANL-04**: Right panel minimized view shows node count and artist list when no artist selected; shows artist details when selected

### Animation Controls

- [x] **ANIM-01**: Particle animation off by default
- [x] **ANIM-02**: Animation toggle in control panel to enable/disable particles

## v1.0 Requirements (Complete)

All 63 v1.0 requirements shipped. See git history for full traceability.

### Infrastructure (5)
### Providers (7)
### Identity Resolution (3)
### Graph Engine (6)
### Rate Limiting & Caching (4)
### Visualization (8)
### Search (3)
### Detail Panel (6)
### Control Panel (6)
### Provider Status (3)
### Export (2)
### Sharing & Navigation (2)
### Packaging (4)
### UI/UX (4)

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Advanced Features

- **ADV-01**: Alternative graph layouts (hierarchical, concentric)
- **ADV-02**: Graph filtering by genre, provider, popularity threshold
- **ADV-03**: Artist comparison mode (side-by-side neighborhood graphs)
- **ADV-04**: Light theme option
- **ADV-05**: LocalStorage auto-save of last session
- **ADV-06**: Persistent historical graph snapshots
- **ADV-07**: User accounts or cloud-synced saved graphs

## Out of Scope

Explicitly excluded for v1.4.

| Feature | Reason |
|---------|--------|
| New paid APIs | Current product constraint is free-tier or no-key providers. |
| Replacing the graph renderer | v1.4 should repair expansion state coherence inside the current graph viewer. |
| New backend service beyond local/proxy request stabilization | The immediate issue is expansion identity/state reliability in the current localhost/build setup. |
| New provider integrations | Reliability of current providers takes priority over expanding surface area. |
| SoundCharts API | $250/mo minimum, 1K trial only, wraps Spotify data -- not independent signal. |
| Demo/seed data mode | User explicitly requires live data only -- no fake/pre-cached data. |
| User accounts / saved graphs | Authentication, database, GDPR -- scope creep for localhost tool. |
| Playlist generation | Requires streaming platform write access, mixes discovery with consumption. |
| Real-time collaborative exploration | WebSocket infrastructure, session management -- massive complexity. |
| 3D visualization | Occlusion, navigation complexity, no analytical benefit over 2D. |
| Audio preview on hover | Streaming rights, hostile UX, API complexity per track. |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| EXP-01 | Phase 16 | Complete |
| EXP-02 | Phase 16 | Complete |
| EXP-03 | Phase 16 | Complete |
| EXP-04 | Phase 16 | Complete |
| EXP-05 | Phase 17 | Complete |
| EXP-06 | Phase 17 | Complete |
| EXP-07 | Phase 17 | Complete |
| EXP-08 | Phase 17 | Complete |
| EXP-09 | Phase 17 | Complete |
| EXP-10 | Phase 17 | Complete |
| FLUID-01 | Phase 18 | Complete |
| FLUID-02 | Phase 18 | Complete |
| FLUID-03 | Phase 18 | Complete |
| FLUID-04 | Phase 18 | Complete |
| FLUID-05 | Phase 18 | Complete |
| REL-01 | Phase 11 | Complete |
| REL-02 | Phase 11 | Complete |
| REL-03 | Phase 12 | Complete |
| REL-04 | Phase 12 | Complete |
| REL-05 | Phase 12 | Complete |
| REL-06 | Phase 12 | Complete |
| ERR-01 | Phase 13 | Complete |
| ERR-02 | Phase 13 | Complete |
| ERR-03 | Phase 13 | Complete |
| ERR-04 | Phase 13 | Complete |
| ERR-05 | Phase 13 | Complete |
| UI12-01 | Phase 14 | Complete |
| UI12-02 | Phase 14 | Complete |
| UI12-03 | Phase 14 | Complete |
| UI12-04 | Phase 14 | Complete |
| UI12-05 | Phase 14 | Complete |
| UI12-06 | Phase 14 | Complete |
| QA-01 | Phase 15 | Complete |
| QA-02 | Phase 15 | Complete |
| QA-03 | Phase 15 | Complete |
| QA-04 | Phase 15 | Complete |
| QA-05 | Phase 15 | Complete |
| BUDG-01 | Phase 9 | Complete |
| BUDG-02 | Phase 8 | Complete |
| BUDG-03 | Phase 8 | Complete |
| NAV-01 | Phase 9 | Complete |
| LINK-01 | Phase 8 | Complete |
| LINK-02 | Phase 10 | Complete |
| VIS-01 | Phase 9 | Complete |
| VIS-02 | Phase 9 | Complete |
| PANL-01 | Phase 10 | Complete |
| PANL-02 | Phase 10 | Complete |
| PANL-03 | Phase 10 | Complete |
| PANL-04 | Phase 10 | Complete |
| ANIM-01 | Phase 9 | Complete |
| ANIM-02 | Phase 9 | Complete |

**Coverage:**
- v1.4 requirements: 5 total
- v1.4 complete: 5
- v1.4 mapped to phases: 5
- v1.4 unmapped: 0
- v1.3 requirements: 10 total
- v1.3 complete: 10
- v1.3 mapped to phases: 10
- v1.3 unmapped: 0
- v1.2 requirements: 22 total
- Mapped to phases: 22
- Unmapped: 0

---
*Requirements defined: 2026-05-03*
*Last updated: 2026-05-05 after milestone v1.4 execution*
