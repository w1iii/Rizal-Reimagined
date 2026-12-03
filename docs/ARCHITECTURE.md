# Architecture

Status: proposed, not implemented. Research checked 2026-12-03.

## System

```text
Vercel static frontend
  React + React Router + TanStack Query
  editorial UI / journey reducer / Motion / MapLibre adapter
  same-origin versioned content snapshot and map assets
                 |
                 | HTTPS public REST, explicit allowed origin
                 v
Render Express API ---- parameterized pg queries ---- Neon PostgreSQL
  Zod contracts          bounded connection pool        reviewed content
  no visitor writes      TLS                           no accounts

Reviewed content release
  --> seed inputs --> PostgreSQL
  --> public snapshot (same schemas, IDs and release version)
```

Prefer two applications plus one shared contracts package. No state library, ORM, Redis, microservices, authentication, CMS, paid map service, or PostGIS initially.

## Proposed workspace

```text
apps/
  web/src/
    app/                 router, providers, scroll/focus management
    components/
      editorial/
      motion/
      feedback/
      accessibility/
    features/
      journey/           state, selectors, controller, map adapter, timeline
      biography/
      works/
      study/
      dilemmas/
      references/
    lib/                 API transport, local persistence, date presentation
    styles/
  web/public/            fonts/licenses, map geometry/style, content snapshots
  api/src/
    config/
    middleware/
    routes/
    services/
    repositories/
    db/
packages/contracts/      shared Zod request/response schemas and inferred types
content/                 reviewed structured data, evidence and rights manifests
db/migrations/
db/seeds/
tests/e2e/
docs/
```

Adapt if real application files arrive later. Never overwrite unknown work or run Git initialization without checking project state.

## Dependency compatibility audit

Registry `/latest` metadata queried directly; these are observed candidates, not an installed or tested lockfile.

| Package | Observed version | Compatibility finding |
| --- | --- | --- |
| react / react-dom | 19.3.1 / 19.3.1 | Match exact versions |
| typescript | 7.0.2 | Compiler/plugin compatibility must be built and tested |
| vite / @vitejs/plugin-react | 8.4.1 / 6.3.1 | Plugin peers include Vite 8; Vite needs Node `^20.19.0 || >=22.12.0` |
| tailwindcss / @tailwindcss/vite | 4.3.5 / 4.3.5 | Vite plugin peers permit Vite 8; use v4 CSS integration |
| react-router | 8.5.3 | Requires Node >=22.22.0 and React/DOM >=19.2.7 |
| @tanstack/react-query | 5.108.4 | React 18/19 supported |
| motion | 14.14.0 | React/DOM 18/19 supported; verify optional peer metadata |
| maplibre-gl | 6.20.0 | ESM-only; namespace/named imports, explicit Vite worker setup, WebGL2 required |
| lucide-react | 1.86.0 | React 19 peer supported |
| express / pg / zod | 5.3.0 / 8.23.1 / 4.6.7 | Node minimums compatible with proposed Node 24 |
| vitest | 5.1.2 | Vite 8 supported; Node 24 permitted |
| @testing-library/react | 16.3.3 | React 19 supported; include compatible @testing-library/dom |
| supertest / @playwright/test | 7.3.2 / 1.65.2 | Node 24 meets declared minima |
| node-pg-migrate | 9.0.0 | pg <9 supported; Node >=20.11.0 |

Local runtime: Node v26.7.0, npm 11.19.0. Recommend Node 24 LTS for local/CI/hosting parity; verify provider runtime availability before pinning exact patch. Do not change machine-wide Node during planning.

Inspect peerDependenciesMeta before installing optional peers. Do not install Remix, React Compiler, Sass, or Babel extras merely because registry lists them. Run a clean package resolution, strict typecheck, build and runtime smoke before accepting matrix. Recheck advisories and licenses; no full security audit completed.

## State ownership

| State | Owner |
| --- | --- |
| Server content and request lifecycle | TanStack Query |
| Active event, filters, route selection, guided playback mode | Journey reducer + narrow context |
| Derived event order, selected location, available visits, active route | Pure selectors, not duplicated state |
| Camera/route drawing handles and dwell scheduling | Imperative controller with cancellation generation |
| Dialog/menu openness, local question input | Feature/component state |
| Shareable event and filters | URL serialized from validated reducer state |
| Saved answers, reviewed results, dilemma paths, preferences | Versioned LocalStorage adapter |

Reducer stores `activeEventId`, period/region filters, optional explicit segment ID, playback status/speed and selection origin. Event determines active place; never keep independently mutable active location/year/panel data.

### Selection rules

1. Validate URL event/filter IDs against loaded release. Invalid link yields useful message and safe default.
2. Single ordered event list drives timeline, text list and playback. Sort by derived earliest date, explicit evidence-backed ordinal if needed, stable ID. Overlapping uncertain dates are not asserted to have known order.
3. On marker click, preserve active event if same location and still visible. Otherwise choose first matching visit chronologically and expose dated visit chooser.
4. Filter excludes selection: pause, select first remaining event; zero results clears selection and routes with clear-filters action.
5. Explicit deep link from another page clears incompatible filters and announces change. Browser back restores encoded selection, never starts playback.
6. Timeline scrubbing previews available event positions; committed selection updates history once. Replace URL during playback/continuous scrub, push only deliberate discrete selections.
7. Serialize normalized state only when URL differs. URL-origin actions do not echo a second history write.
8. Events without a known mappable location remain readable; do not invent a coordinate or imply camera destination.

## Map architecture

Use MapLibre directly behind `JourneyMapAdapter`, without another React map wrapper. One map instance per mounted journey route; event/filter changes only update sources, filters, feature state and camera. Leaving journey disposes map; returning restores selection without trying to preserve hidden GPU contexts indefinitely.

MapLibre v6 setup must use named/namespace ESM imports, local CSS, and bundler-emitted same-origin worker URL configured before map creation. Verify installation snippet for exact pinned release. Handle constructor/GPU errors, style/source failures and context loss separately.

### Basemap choice

| Option | Decision |
| --- | --- |
| Self-hosted Natural Earth land/coastlines, custom MapLibre style | Recommended: public domain, full palette control, no provider keys, no live basemap dependency |
| Hosted vector tiles | Defer: useful for street detail but requires fresh provider terms, quota and attribution review |
| Antique raster | Defer unless licensed, georeferenced and useful; never stretch artwork beneath arbitrary points |
| Static SVG from supplied concept | Composition only; lacks geographic interaction and cannot replace real map |
| Leaflet alternative | Not selected; MapLibre native line layers/camera better suit stated requirements |

Use simplified low-resolution world geometry first; higher-detail Natural Earth geometry at closer scales if measured budgets permit. Choose appropriate scale and topology-aware simplification; verify Philippines islands remain visible. Limit maximum zoom to honest atlas detail; city coordinates can be precise while coastline geometry remains generalized. Do not promise street-level navigation.

No political boundary layers by default. Display “Modern generalized coastlines; not nineteenth-century political boundaries.” Add “Made with Natural Earth” and reference entry. Coastlines can differ historically, not merely political borders.

Layer order: paper-colored background → land/lakes → coastline → graticule → noninteractive sparse labels → travel connections → places/clusters → selected place. Decorative compass remains north-aligned; disable rotation/pitch to avoid false orientation.

Aggregate events into one feature per location, with visit IDs/counts. Cluster nearby distinct locations, not repeated visits at identical coordinate. Use map-native circle/symbol layers; keyboard chronological/place list is complete accessible alternative. Selected place uses distinct ring and text, not color alone.

### Geographic route integrity

Segment identifies departure/arrival events, not only cities. Keep endpoint evidence separate from route-shape evidence. Supported classifications: documented path, documented stop sequence with illustrative geometry, endpoint-only illustrative connection. Missing travel evidence means no travel segment.

Use WGS84 `[longitude, latitude]`, antimeridian-safe segments and padded fit bounds. Dashed/solid styles plus text distinguish inferred geometry from documented path. Do not auto-connect events across filtered-out stops as if resulting shortcut were historical travel.

## Playback controller

State machine: idle → playing/transit → playing/reading → paused or completed. Reducer holds discrete status; elapsed animation state stays outside React render loop.

- Explicit Play only. Traverse current filtered event set and label it as filtered journey.
- Sequence departure emphasis, route reveal, camera movement, arrival emphasis and narrative update. Current-event/arrival commit is atomic; progress may show “Travelling to…” before commit.
- Manual marker/timeline/filter/gesture/previous-next, full reading, route navigation or hidden tab pauses immediately.
- Pause stops camera and route animation, preserves elapsed time and stage; resume continues remaining transit/read dwell. Selecting another event abandons prior transit.
- Each command increments generation token; stale timer/request/map callbacks cannot commit.
- Keep one dwell timer and route animation frame handle; call `map.stop()`, remove listeners and cancel handles on replacement/unmount.
- Suggested reading time: `max(10 seconds, words / 180 * 60)` divided by selected speed, with displayed speed and easy pause. Validate with actual narrative length.
- Reduced motion: no camera flights or progressive geographic reveal. Explicit playback may advance discrete events after readable dwell with optional short fade.

## Free-demo content availability

Seed dataset and snapshot derive from one reviewed content release. Each snapshot contains schema version, release version, generation date, sources and provenance. It is not a manually maintained second historical dataset.

Use immediately available same-origin snapshot as honest initial content; API revalidation occurs in background. Show small “Published archive edition …” status; on API failure retain it and explain service unavailable. Swap validated releases atomically, reconcile IDs, pause playback on changed/removed selected records.

Lazy-load read snapshots for works/study/dilemmas/references; do not ship all narratives in initial bundle. Public quiz snapshots exclude scoring keys. API evaluation unavailable → preserve responses and show retry, never invent score or imply successful evaluation.

## Route transitions, scrolling and focus

Persistent AppShell outside keyed route content. Use React Router declarative mode provisionally; verify v8 behavior in Phase 2. Freeze outgoing route element/location correctly; do not animate an old key while rendering new content inside it.

Key page transition by pathname, not query/hash. Incoming content becomes interactive immediately; outgoing inert/aria-hidden snapshot or frozen element cannot receive clicks/focus. Keep overlap brief; no queue of obsolete pages. Heading/divider reveal should not blank initial journey/map.

Custom scroll restoration stores positions by history entry, restores POP, resets PUSH pathname changes, respects anchors and journey query updates. It must not conflict with browser native restoration. Focus new route heading after mount; same-page event changes use concise announcements without stealing focus. Modal dialogs return focus to opener; nonmodal dispatch never traps map focus.

## Security and persistence

Public GET content; POST evaluation performs no database writes. Parameterized repositories, strict Zod inputs, allowlisted ordering, safe content rendering, no raw untrusted HTML or popup `setHTML`.

LocalStorage is untrusted: bound payload size, schema/version check, recover corruption, catch quota/security errors, reset only feature-specific keys, support clearing local progress. No sensitive information, tokens or visitor identity. Prefer draft memory fallback when browser storage blocked.

No automatic external image/source retrieval on API requests, uploads or public editing. Provider accounts are deployment-owner accounts only, never visitor authentication.

## Documentation sources

- npm package metadata: `https://registry.npmjs.org/<package>/latest` (scoped package names URL-encoded).
- https://maplibre.org/maplibre-gl-js/docs/guides/v5-to-v6-migration-guide/
- https://maplibre.org/maplibre-gl-js/docs/examples/animate-a-line/
- https://www.naturalearthdata.com/about/terms-of-use/
- https://operations.osmfoundation.org/policies/tiles/
- https://reactrouter.com/api/declarative-routers/BrowserRouter
- https://reactrouter.com/api/hooks/useNavigationType
- Motion, hosting and historical references appear in their dedicated documents.

Context7 library retrieval supplemented official pages. Exact package runtime compatibility remains untested until installation and build.
