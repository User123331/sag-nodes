# Similar Artists Graph Engine

## What This Is

An open-source artist similarity graph engine with a React-based localhost viewer. Users input a seed artist, the engine fetches and computes similarity data from multiple live APIs (ListenBrainz, MusicBrainz, Last.fm, Deezer, TasteDive, and optionally Spotify), then renders an interactive force-directed node graph showing related artists, their connections, and rich cross-platform metadata. Built as a monorepo with a standalone engine package (`@similar-artists-graph/engine`) and a reference viewer (`@similar-artists-graph/viewer`).

## Core Value

Anyone can type an artist name and instantly explore their relational neighborhood as a rich, interactive graph — with cross-platform metadata depth that makes each node a window into an artist's full digital presence.

## Requirements

## Current Milestone: v1.4 Expansion Fluidity & Engine State Coherence (Complete)

**Goal:** Make graph expansion reliable and fluid after page reloads, URL restores, React StrictMode initialization, and engine replacement so visible graph nodes always expand through the matching live engine state.

**Target features:**
- URL restore cannot render a graph from a stale engine instance after the store has moved to a newer engine
- Default app engine initialization is idempotent so React StrictMode does not replace a usable engine unnecessarily
- Expansion stays available for visible valid MBID nodes after reload/hash restore
- Regression coverage for stale URL restore results and previous detail-panel expansion diagnostics

### Validated

<!-- Shipped and confirmed valuable in previous milestones -->

- ✓ Multi-provider data fetching (ListenBrainz, MusicBrainz, Last.fm, Deezer, TasteDive) — v1.0
- ✓ Spotify provider (optional credential-based fallback, dev mode only) — v1.0
- ✓ Cross-platform identity resolution with MBID as canonical anchor + fuzzy matching — v1.0
- ✓ Interactive force-directed graph (react-force-graph-2d) with zoom, pan, drag — v1.0
- ✓ Recursive click-to-expand exploration (similar artists of similar artists) — v1.0
- ✓ Rich artist detail panel with cross-platform metadata, genres, images, external links — v1.0
- ✓ Graph data export (JSON, Gephi-compatible) — v1.0
- ✓ Control panel: depth slider, provider toggles, node limit, reset, layout toggle — v1.0
- ✓ Provider status indicator (active, rate-limited, erroring) — v1.0
- ✓ Rate-limit aware request queue with backoff and caching — v1.0
- ✓ Node deduplication across providers and expansion paths — v1.0
- ✓ Engine as standalone importable npm package (Node.js + browser compatible) — v1.0
- ✓ Viewer components individually exportable for Next.js consumption — v1.0
- ✓ Dark-first minimalist UI — graph IS the UI — v1.0
- ✓ Node sizing by popularity, coloring by genre cluster — v1.0
- ✓ Edge thickness/opacity by similarity strength — v1.0
- ✓ 200+ node performance without lag (Canvas/WebGL rendering) — v1.0
- ✓ Node limit slider controls engine budget, not only viewer filtering — v1.1
- ✓ Spatial arrow navigation works in main and detail-panel views — v1.1
- ✓ MusicBrainz external URLs flow into detail-panel links — v1.1
- ✓ Manual left/right panel collapse with useful minimized states — v1.1
- ✓ Particle animation is off by default and toggleable — v1.1
- ✓ API request errors are classified, retried, timed out, and surfaced without raw internal error strings — v1.2
- ✓ Provider rate limits use real cooldown metadata where available, including `Retry-After` and ListenBrainz `X-RateLimit-Reset-In` — v1.2
- ✓ Search and expansion degrade to partial results when one provider fails or returns no data — v1.2
- ✓ Deezer/proxy and browser request failures have explicit handling rather than generic graph failures — v1.2
- ✓ Provider status UI shows fetching, active, no-data, rate-limited, erroring, and retry/recovery states — v1.2
- ✓ Graph-first UI refresh covers search, panels, controls, graph chrome, loading, empty, and error states — v1.2
- ✓ Regression coverage includes provider error fixtures, request queue edge cases, viewer recovery helpers, typecheck, tests, and production build — v1.2
- ✓ DetailPanel and GraphCanvas share expansion failure diagnostics instead of generic expansion failure copy — v1.3
- ✓ Expansion preflight distinguishes missing MBID, stale graph state, provider failure, and unexpected exceptions — v1.3
- ✓ Last.fm fallback name IDs are excluded from expandable graph state — v1.3
- ✓ DetailPanel disables expansion for non-expandable selected nodes and graph reset/replacement clears stale selection state — v1.3
- ✓ URL/hash restore ignores stale engine results before writing graph state — v1.4
- ✓ Default app engine initialization is idempotent when an engine already exists — v1.4
- ✓ Regression coverage protects stale URL restore and existing expansion diagnostics — v1.4

### Active

<!-- Current scope complete; next active scope not selected yet. -->

- [x] Prevent URL/hash restore from writing graph state produced by a stale engine instance.
- [x] Make app-level default engine initialization idempotent so StrictMode double effects do not replace the engine behind the current graph.
- [x] Preserve valid expansion from DetailPanel and GraphCanvas after reload, URL restore, and engine replacement races.
- [x] Add regression coverage for stale URL restore results and expansion diagnostics.


### Out of Scope

- Demo/seed data mode — app must work with live data from day one
- Proprietary scoring algorithms (momentum score, breakout probability)
- User authentication / subscription management
- Historical time-series data storage
- Playlist intelligence features
- Mobile app — web-first
- Real-time chat or social features

## Context

- Spotify gutted its public API in late 2024 and continued restricting endpoints through Feb 2026. Related artists, recommendations, audio features, top tracks, popularity, and follower counts are removed for new apps. This makes multi-source resilience critical.
- No open-source alternative exists for interactive artist graph exploration. Existing tools (Chartmetric $160+/mo, Songstats) are expensive and opaque.
- The engine will eventually be consumed by a private Next.js-based paid music analytics dashboard. Architecture must support SSR compatibility, API route integration, and theming override.
- Target users: indie artists, small managers/labels, music data enthusiasts, developers building music apps, researchers.
- Current build already has a request queue, provider status, and partial warning plumbing, but v1.2 research found gaps: `SearchBar` creates a MusicBrainz queue at 5 req/sec, `RequestQueue` does not honor parsed retry delays, provider warnings lose structured retry/cooldown metadata, and UI toasts expose raw error kinds.
- Official API docs confirm that MusicBrainz requires no more than 1 request/sec with a meaningful User-Agent, ListenBrainz exposes rate-limit response headers, Spotify uses 429 with `Retry-After`, and fetch resolves normally on HTTP errors unless callers inspect `Response.ok`.
- v1.3 investigation found the exact toast string only in `DetailPanel.handleExpand`. That path called `engine.expand(selectedNode.mbid)` and collapsed every `err` result or thrown exception into `Expansion failed. Try again.`. `Engine.expand` rejects non-UUID MBIDs and nodes absent from the engine's internal graph before provider calls begin. Last.fm could emit `artist.name` as the similarity ID when a response had no valid MBID, so a visible graph node could be selected even though the expansion API rejected it.
- v1.3 repair keeps canonical MusicBrainz UUID MBIDs as the expansion contract, filters Last.fm fallback name IDs out of expandable graph state, exposes `Engine.canExpand`, and guards both DetailPanel and GraphCanvas expansion through shared diagnostics.
- v1.4 investigation found a remaining stale-engine race: `useUrlState` could restore graph data from an older `engine.exploreByMbid()` promise after the Zustand store had been updated to a newer engine. That left visible nodes paired with an empty or different internal engine graph, making expansion preflight treat every node as stale. React StrictMode can amplify this by double-running app initialization in development.

## Constraints

- **No paid APIs**: Everything must work with free-tier API keys or no keys at all (ListenBrainz and MusicBrainz require no auth)
- **TypeScript strict mode**: No `any` types in public API surface
- **Engine bundle size**: Under 50KB gzipped, no heavy dependencies
- **Browser compatibility**: Chrome, Firefox, Safari, Edge (last 2 versions)
- **License**: MIT — no GPL-contaminating dependencies
- **SSR safe engine**: No browser-only deps in engine package; use `fetch` not `axios`
- **ESM-first exports**: With CJS fallback for engine
- **Package manager**: pnpm with workspace monorepo

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| No demo/seed mode | User wants live data from day one — real artists, not generated | — Pending |
| react-force-graph-2d for visualization | Most mature React force graph lib, Canvas/WebGL, 1000+ nodes, active maintenance | — Pending |
| pnpm monorepo (engine + viewer) | Engine is standalone library, viewer is reference implementation | — Pending |
| Zustand for viewer state | Lightweight, React-native, no boilerplate | — Pending |
| MusicBrainz as identity anchor | MBID as universal key across providers | — Pending |
| All 6 providers for v1 | User wants ambitious scope; every provider is must-have | — Pending |
| Research Spotify workarounds | Spotify API heavily restricted; research what's still public | ⚠️ Revisit |
| SoundCharts API rejected | $250/mo, 1K trial only, just wraps Spotify data — not viable for free project | ✓ Good |
| Spotify related artists already wired | Endpoint works but restricted to dev mode (5 users) — keep as optional fallback | ✓ Good |
| Vite for viewer, tsup for engine | Vite = fast HMR for viewer; tsup = ESM+CJS for library | — Pending |
| Vitest for testing | Aligned with Vite ecosystem | — Pending |
| v1.2 prioritizes API reliability before visual refresh | Most user-visible failures are request/provider failures; polish should happen after errors are classified and recoverable | ✓ Good |
| Provider failures are normal partial-data states | Multi-provider graph should remain useful when one provider is down, rate-limited, missing data, or blocked by browser policy | ✓ Good |
| Modern UI remains graph-first and operational | The viewer is a data exploration tool, not a landing page; improvements should make scanning, recovery, and repeated use faster | ✓ Good |
| Expansion requires canonical identity or explicit non-expandable state | The engine's expansion contract accepts MBID graph nodes, but providers can surface similarity entries without MBIDs; the UI must not offer opaque expansion failure for expected identity gaps | ✓ Good |

---
*Last updated: 2026-05-05 after milestone v1.4 execution*
