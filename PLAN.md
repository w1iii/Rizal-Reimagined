# Rizal Reimagined — Development Plan

Status: implemented locally through the functional phases on 2026-12-03 (no hosting, per user instruction); content release `2026-12-03-reviewed-1` reviewed by Claude at the user's request (human historian sign-off still advisable). See "Implementation status" in Section 13. Audit date: 2026-12-03.

## Inputs and decisions

- Read `Project Plan .docx` in full, including every paragraph and table paragraph in its document XML. Archive contains no embedded media, comments, headers, or footnotes.
- Inspected complete structure and CSS of `rizal-design-concept.html`; embedded SVG geometry is a static composition reference, not an implementation.
- `design-reference.png` and `rizal-design-preview.png` absent. User authorized HTML as visual baseline. No rendered-image comparison completed.
- Project contains references only: no application, package manifest, lockfile, tests, or Git repository.
- User selected free demo first. No paid subscriptions or infrastructure provisioning authorized.
- Master prompt overrides DOCX home/map separation: map and timeline belong at `/`, with module links below.
- Content source (user decision 2026-12-03): Claude researches historical and educational content through web search and direct reading of fetched source pages (Section 10). Snippets are discovery only. User reviews each content release before publication.
- Git and early deployment (user decision 2026-12-03): `git init` and a skeleton deployment to Vercel/Render/Neon free tiers are authorized in Phase 2. User supplies hosting-account access. No paid tier.
- Runtime (user decision 2026-12-03): Node 26 LTS everywhere (Section 2).
- Planning approval is separate from switching agents. Do not begin application code until approval.

## Functional scope and traceability

| ID | Requirement | Acceptance evidence |
| --- | --- | --- |
| F01 | Public, no-login application; persistent masthead, mobile menu, six main routes, themed 404 | Clean-browser navigation without credentials; no auth middleware, account tables, or gated deployment |
| F02 | `/` displays compact introduction and real geographical map immediately within initial viewport | Screenshots at 375, 768, 1024, 1440px; no splash, forced loader, or promotional hero |
| F03 | Zoom, pan, reset, supported fullscreen, clusters, region/period filters, fit route, keyboard/text alternative | Map integration and browser tests; unsupported capabilities explained |
| F04 | Single event selection synchronizes map, timeline, dispatch, route, URL, and multiple visits | Reducer and browser tests; map not recreated during selections |
| F05 | 1861–1896 timeline: year/event navigation, scrub, milestones, previous/next, filter, progress, speed, reset | Ordering, uncertain dates, boundaries, empty result, and keyboard tests |
| F06 | Explicit-start guided playback; interruptible camera and map-native ink routes | Pause/resume, speed, restart, reading dwell, stale-callback, manual-interruption tests |
| F07 | Dispatch includes date precision, location, significance, narrative, works, media, citations, full reading view | Citation checks, accessible dialogs, inline mobile dispatch strip plus modal reader |
| F08 | Biography: childhood, family, tutoring, creative works, Ateneo, UST, Madrid, reform, Dapitan projects, trial, martyrdom | Reviewed chronology with expandable narratives and journey deep links |
| F09 | Works: both novels, character allegories, chapter breakdowns, summaries, themes, quotations, essays, poetry | All five named works; Spanish poem plus rights-cleared English and Tagalog editions |
| F10 | Study: guides, MCQ and identification banks, scoring, explanations, discussions, modern relevance, team reflections | Authoritative API scoring, documented identification aliases, local draft/result persistence |
| F11 | Dilemmas: sourced context, branching choices/consequences, reflections, restart, local persistence | Every branch reachable; historical facts separated from hypothetical outcomes |
| F12 | References: searchable/filterable primary and secondary sources, articles, institutions, images, maps | Citation deep links, empty states, complete rights/attribution records |
| F13 | Cohesive motion, page transitions, real loading/error/empty/success states | Motion/accessibility/browser tests across all routes |
| F14 | Public API, normalized PostgreSQL, migrations, idempotent seeds, validation, security, cache | Supertest and real PostgreSQL integration tests; ER diagram in DATABASE.md |
| F15 | WCAG 2.2 AA target, reduced motion, responsive layouts, optimized media | Automated checks plus manual keyboard, screen-reader, contrast, touch reviews |
| F16 | Deployable frontend/backend/database; documented free-tier limits | Build and deployment smoke tests, snapshot fallback, logs, backup/restore evidence |

Optional DOCX guest nickname: not required; omit initially. No public score collection, leaderboard, comments, visitor submissions, CMS, analytics, audio, or user accounts. Team reflections are curated content, not a shared-writing platform.

## Phase gates

### Phase 1 — Audit, research, design planning

Prerequisites: reference files and master prompt.

- [x] Audit directory and read full DOCX.
- [x] Inspect HTML design source and reconcile functional scope.
- [x] Confirm HTML visual baseline and free-demo priority.
- [x] Calculate proposed solid-color contrast ratios.
- [x] Inspect official Motion documentation/example source and map/license/hosting documentation.
- [x] Check current npm versions, engines, peer requirements; record provisional matrix.
- [x] Produce ten planning documents and text wireframes.
- [x] Plan review: scheduling gaps, simplifications and corrections incorporated; user decided content source, early deployment and Node 26.
- [ ] Approve desktop/mobile layouts, data policy, architecture, phase gates.
- [ ] Complete rendered mockup review; no pixel-level visual approval claimed.

Exit: explicit planning approval. Missing PNGs are not blockers after user's HTML-baseline decision.

### Phase 2 — Foundation and bounded technical spikes

Depends on Phase 1 approval.

- [ ] `git init`; npm workspaces, strict TypeScript, lint/format, reproducible lockfile; Node 26 LTS pinned via `.node-version` and `engines.node: "26.x"`.
- [ ] Verify exact dependency matrix through clean install, typecheck, production build, browser smoke.
- [ ] Validate React Router v8 data router (`createBrowserRouter`) with `<ScrollRestoration>` and route transitions; MapLibre v6 worker/CSP/WebGL2 support.
- [ ] Build map data pipeline: Natural Earth → mapshaper → simplified GeoJSON (1:50m world, 1:10m clipped to Philippines) and self-hosted glyph PBFs for one label font (Section 4).
- [ ] Define content authoring format in `content/` (YAML records validated by shared Zod schemas) and implement `npm run content:validate`, so content research runs in parallel with code.
- [ ] Implement tokens, local fonts/licenses, semantic masthead, navigation, footer, route boundaries.
- [ ] Implement motion provider/presets, transitions, loading/error components.
- [ ] Build responsive journey shell without hiding initial map area behind animation.
- [ ] Set up Vitest, RTL, Supertest, Playwright and disposable PostgreSQL via Docker `postgres:<Neon's major version>` (local and CI).
- [ ] Deploy skeleton: frontend shell on Vercel, API `/health` on Render, migrated empty Neon database. Verify public access without login, SPA deep links, map worker under CSP, CORS and Render cold start.

Exit: shell passes keyboard/navigation checks, layout review, build, and initial executed tests; skeleton reachable at public URLs. If runtime-major compatibility fails, select documented compatible versions rather than force peer overrides.

### Phase 3 — Interactive journey vertical slice

Depends on Phase 2; minimal sourced content research starts before this phase.

- [ ] Research (Section 10) and user-approve first small, cited historical event set and geographically accurate place coordinates.
- [ ] Validate fixture with shared Zod contracts; label development-only unverified fixtures.
- [ ] Implement MapLibre custom atlas style, self-hosted Natural Earth geometry, graticule, attribution.
- [ ] Implement authoritative selection reducer, URL hydration, filters, deterministic ordering.
- [ ] Implement timeline, visit chooser, dispatch, full dispatch view and text-based list.
- [ ] Implement clusters, map controls, camera cancellation, desktop side panel and inline mobile dispatch strip.
- [ ] Exercise real MapLibre rendering, GPU failure, network errors, no-result recovery.

Exit: map/timeline/dispatch synchronization proven at four required widths; no fabricated historical content published. Fixture transport is temporary, not completed API integration.

### Phase 4 — Historical dataset and backend

Depends on contracts defined in Phase 2 and vertical slice; research continues throughout.

- [ ] Web-research itinerary across Philippines, Asia, Europe, America (Section 10 method); distinguish candidate stops from verified visits.
- [ ] Record claim-level citations, date precision, coordinate precision, conflicts, media and translation rights.
- [ ] Implement schema, migrations, indexes, transactional idempotent seeds and validators.
- [ ] Implement all public versioned endpoints and authoritative quiz evaluator.
- [ ] Integrate TanStack Query, pagination/search, request cancellation and typed error contracts.
- [ ] Generate reviewed, versioned public read snapshot from same content release as database seeds.
- [ ] Verify snapshot/API content-version match; on mismatch show reload notice, keeping event selection in the URL.

Exit: public API and fresh database tests pass; first content release covers all life periods with citations. Exact event count determined by evidence, not invented to fill quota.

### Phase 5 — Guided storytelling

Depends on synchronized journey and reviewed segment evidence.

- [ ] Implement geographic route geometry classification and legend.
- [ ] Implement map-native ink reveal and camera sequencing.
- [ ] Implement play/pause, previous/next, speed, restart, readable dwell and progress.
- [ ] Cancel stale timers, animation frames, camera completions and detail requests.
- [ ] Pause on user actions, hidden tab, detailed reading and navigation.
- [ ] Implement reduced-motion discrete event advancement without animated camera/route sequences.

Exit: interruption/race-condition/browser tests executed, no screen-space SVG pretending to be geographical routes.

### Phase 6 — Educational modules

Depends on foundation, contracts, reviewed content and backend.

- [ ] Biography chronology, images, expansion, journey links.
- [ ] Literary columns, chapter guides, character analysis, lawful excerpts and multilingual poem reader.
- [ ] Study guide navigation, MCQ/identification quizzes, explanations, results and local persistence.
- [ ] Discussion prompts, contemporary relevance and attributed team reflections.
- [ ] Reviewed dilemma graphs, reflections, branch/restart controls and local persistence.
- [ ] Reference index, search, filters and attribution.
- [ ] Context-specific loading/error/empty/success states and transitions for every module.

Exit: all required modules work with actual API; persisted data survives reload and corrupt/blocked storage fails safely.

### Phase 7 — Release review and deployment

Depends on all functional phases.

- [ ] Historical/editorial/rights review, all conflicts resolved or explicitly disclosed.
- [ ] Execute complete automated suite and real browser/accessibility review.
- [ ] Capture 375/768/1024/1440px screenshots, including errors and reduced motion.
- [ ] Measure Core Web Vitals proxies, bundles, map startup, database queries; fix regressions.
- [ ] Review CSP, CORS, rate limiting, environment handling, SQL and dependency findings.
- [ ] Promote reviewed release to the Phase 2 deployment (authorized; requires hosting-account access).
- [ ] Test public URLs without platform login, API cold start, snapshot, deep links and quiz evaluation.
- [ ] Verify backup/restore procedure and update PROGRESS.md with exact executed evidence.

Exit: Definition of Done met. Free-demo degradations disclosed, not renamed production uptime guarantees.

## Release acceptance

- [ ] Interactive map visible at `/` without autoplay or gated access.
- [ ] All F01–F16 acceptance evidence recorded.
- [ ] Historical claims supported; all media and translations cleared.
- [ ] Map-native route animation and guided controls functional.
- [ ] Every visible control has behavior, disabled-state reason, or capability fallback.
- [ ] WCAG target reviewed manually and automatically; reduced motion verified.
- [ ] Tests and production build actually executed successfully.
- [ ] Free-tier limits, unsolved issues and content limitations clearly documented.

## Main risks

| Risk | Mitigation / gate |
| --- | --- |
| Incomplete or conflicting itinerary | Publish only reviewed claims; retain alternative accounts and source locators |
| Static concept mistaken for functional site | Rebuild components/map; no reuse of SVG pixel coordinates as geography |
| Cold backend undermines immediate exploration | Versioned verified static snapshot; honest service status; API scoring not faked |
| Older devices lack WebGL2 | Chronological alternative; real-device review; map initialization error recovery |
| Current major packages introduce breaking changes | Pin, install/build/test; check Router v8 and MapLibre v6 rather than old tutorials |
| Mobile dispatch crowds small map | Inline dispatch strip below map, never overlaying it; separate modal reading dialog |
| Content volume exceeds research capacity | Authoring format and validator in Phase 2; research runs in parallel; release covers the verified subset rather than invented filler |
| Late deployment surprises | Skeleton deployed in Phase 2; CSP/worker/CORS/cold start verified early |
| Animation races, history loops | Reducer actions, generation tokens, single scheduler, guarded URL serialization |
| Translation/image copyright | Edition/asset-specific rights review; no assumption that archive access grants reuse |
| Broad scope encourages shallow modules | Gate vertical slices; release no decorative or untested substitutes |

## Document authority

User requested full plan in root `PLAN.md` and explicitly prohibited implementation. This file is self-contained and authoritative. Existing `docs/ARCHITECTURE.md` and `docs/DESIGN_SYSTEM.md` are supporting planning notes, not application implementation. They predate the 2026-12-03 review; where they conflict with this file (mobile sheet, Node 24, declarative router, content_releases versioning, dwell formula), this file wins.

The originally requested ten-document structure is represented by sections below. Separate documents may be extracted during approved implementation without changing these decisions:

| Original document | Covered here |
| --- | --- |
| PLAN.md | Requirements, phases, acceptance gates |
| ARCHITECTURE.md | Sections 1–5 |
| DESIGN_SYSTEM.md | Section 6 |
| MOTION_SYSTEM.md | Section 7 |
| DATABASE.md | Section 8 |
| API.md | Section 9 |
| HISTORICAL_DATA.md | Section 10 |
| TESTING.md | Section 11 |
| DEPLOYMENT.md | Section 12 |
| PROGRESS.md | Section 13 |

No code installation, schema migration, database seed, browser test, application build, hosting provisioning or deployment has been performed.

---

## 1. Repository audit and requirements reconciliation

### Available files

| File | Audit finding |
| --- | --- |
| `Project Plan .docx` | Full document XML read, including paragraph text within tables; no embedded media or additional textual parts |
| `rizal-design-concept.html` | Complete CSS and page structure inspected; static inline SVG, nonfunctional sample controls |
| `design-reference.png` | Missing; no image analysis claimed |
| `rizal-design-preview.png` | Missing; no preview analysis claimed |

User approved HTML as visual planning baseline. A rendered browser screenshot comparison remains future work; source analysis is not visual validation.

No application code, manifest, lockfile, build configuration, tests or Git repository existed at initial audit. Existing references must remain untouched.

### Complete DOCX scope

- Public education for students, educators and academic evaluators.
- Interactive lifetime timeline, travel map across Asia/Europe/America, localized historical context.
- Birth in Calamba through martyrdom at Bagumbayan.
- Childhood, family, tutoring, early creative works.
- Ateneo Municipal de Manila, UST, Universidad Central de Madrid education.
- Dapitan exile/community projects, trial and execution.
- Locations with visit years, significance and associated writings.
- Novels: plot summaries, character allegories, themes, historical impact.
- Poetry: original Spanish, English and Tagalog translations and historical context.
- Essays: both named essays with deeper contextual analysis.
- Study guides and chapter breakdowns.
- Topic-based MCQ and identification quizzes with instant scoring and explanations.
- Nationalism, reform/revolution, civic identity discussions.
- Curated modern-relevance articles and team reflections.
- Branching historical scenarios and educational consequences.
- Responsive design, WCAG accessibility, no login, local browser progress.
- Optional guest nickname permitted by DOCX but not necessary; omitted to minimize identity collection.

### Conflicts resolved

1. DOCX separate introductory home and travel-map pages become one map-first `/` route, as master prompt requires.
2. DOCX biography/timeline page remains `/biography`; authoritative interactive geographic timeline lives at `/`.
3. “Historical consequences” in dilemmas cannot imply hypothetical branches happened. Show verified context and actual history separately from hypothetical outcomes.
4. “High-resolution media” does not mean sending original oversized scans to mobile; preserve archival links while serving optimized lawful derivatives.
5. “Instant scoring” depends on authoritative backend evaluation; cold-start failures must be visible, retryable and preserve answers.
6. “Production-ready” means maintainable, tested and deployable software; free demo hosting does not provide production uptime guarantees.

## 2. Proposed stack and compatibility gates

### Stack

- Frontend: React, strict TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, Motion for React, MapLibre GL JS, Lucide React.
- Backend: Node.js, Express, strict TypeScript, PostgreSQL, `pg`, parameterized SQL, Zod.
- Tests: Vitest, React Testing Library, Supertest, Playwright, actual disposable PostgreSQL.
- Delivery: Vercel frontend, Render backend, Neon PostgreSQL; free demo first.
- Package management: npm workspaces and one reproducible lockfile.
- No extra animation library, global state library, ORM, Redis, PostGIS, CMS or authentication.
- Supporting packages to version-check in Phase 2: `helmet`, `cors`, `express-rate-limit`, `pino`, `@testing-library/dom`, `@testing-library/user-event`, `@axe-core/playwright`; dev tools `mapshaper` and a font-to-glyph-PBF generator.

### Observed registry candidates

Registry metadata checked 2026-12-03; not installed, pinned or runtime-tested.

| Package | Observed latest | Important constraint |
| --- | --- | --- |
| react / react-dom | 19.3.1 / 19.3.1 | Exact version match |
| typescript | 7.0.2 | Native (Go) compiler; typescript-eslint and other JS-API tools may lag. Fall back to latest 6.x if lint/tooling fails |
| vite / @vitejs/plugin-react | 8.4.1 / 6.3.1 | Plugin permits Vite 8 |
| tailwindcss / @tailwindcss/vite | 4.3.5 / 4.3.5 | Use v4 CSS/Vite integration |
| react-router | 8.5.3 | Node >=22.22.0, React/DOM >=19.2.7 |
| @tanstack/react-query | 5.108.4 | React 18/19 |
| motion | 14.14.0 | React/DOM 18/19 |
| maplibre-gl | 6.20.0 | ESM-only, WebGL2, explicit bundler worker setup |
| lucide-react | 1.86.0 | React 19 permitted |
| express | 5.3.0 | Node >=18 |
| pg | 8.23.1 | Node >=16 |
| zod | 4.6.7 | Shared frontend/backend contracts |
| vitest | 5.1.2 | Vite 8 permitted; confirm Node 26 engines |
| @testing-library/react | 16.3.3 | React 19; matching DOM testing dependency needed |
| supertest | 7.3.2 | Node >=14.18 |
| @playwright/test | 1.65.2 | Node >=20 |
| node-pg-migrate | 9.0.0 | Node >=20.11, pg <9 |

Local Node is v26.7.0, npm 11.19.0. Use Node 26 LTS across development, CI and hosting: Active LTS since October 2026 (maintenance from October 2027, end of life April 2029), Vercel's default for new projects, and selectable on Render through `NODE_VERSION` or `.node-version` (Render's default is still 24). Node 24 is in maintenance. Pin the major in `engines` and `.node-version`; confirm the resolved patch on both hosts during the Phase 2 skeleton deployment.

Phase 2 must:

1. Inspect actual engines, exports and optional-peer metadata.
2. Resolve without `--force` or `--legacy-peer-deps`.
3. Pin known compatible versions and commit lockfile if Git is later authorized/initialized.
4. Run typecheck, clean build and browser smoke.
5. Check advisories and licenses; record exceptions rather than claiming unperformed security audit.

Newest versions are candidates, not a requirement. If major-version interoperability fails, choose a tested compatible release and document why. Do not install Remix or React Compiler merely because optional peers appear in metadata.

## 3. Application architecture

```text
Vercel frontend
  AppShell: masthead, navigation, footer, focus/scroll management
  React Router: six routes + full reading views + themed 404
  TanStack Query: remote content, caching, cancellation, refresh status
  Journey reducer: event selection, filters, playback mode
  Map adapter: MapLibre sources/layers/camera
  Motion provider: shared presets and reduced motion
  Versioned persistence: browser progress/preferences
  Versioned snapshots: reviewed same-origin public content
                         |
                         | public HTTPS REST
                         v
Render API
  middleware → validated routes → services → parameterized repositories
                         |
                         | TLS, bounded connection pool
                         v
Neon PostgreSQL
  historical content, citations, works, guides, quizzes, dilemma graphs
  no visitor accounts or progress tables
```

### Proposed repository layout

```text
apps/
  web/
    src/
      app/                    router/providers/focus/scroll
      components/
        editorial/
        motion/
        feedback/
        accessibility/
      features/
        journey/
          state/
          map/
          timeline/
          dispatch/
          playback/
        biography/
        works/
        study/
        dilemmas/
        references/
      lib/                    transport/date/persistence
      styles/
    public/
      fonts/
      maps/
      media/
      content/
  api/
    src/
      config/
      middleware/
      routes/
      services/
      repositories/
      db/
packages/
  contracts/                  Zod schemas/inferred TypeScript types
content/                      reviewed source inputs/rights manifests
db/
  migrations/
  seeds/
tests/
  e2e/
docs/
PLAN.md
```

No implementation files created merely to reserve this structure.

### State ownership

| Concern | Owner |
| --- | --- |
| Historical content and resource lifecycle | TanStack Query |
| Active event, filters, playback status/speed, explicit segment choice | Journey reducer/context |
| Active location, event order, available visits, derived route | Pure selectors |
| Camera animation, drawing frame, dwell timer, cancellation token | Imperative journey controller |
| Current question input, menu/dialog openness | Component/feature state |
| Shareable selection and filters | Validated URL representation |
| Quiz drafts/results, dilemma path, visitor preferences | Versioned LocalStorage |

Reducer stores event ID, not independent mutable map location, timeline year and panel object. This prevents synchronization loops. Narrow contexts and memoized selectors prevent unrelated map rerenders.

### Selection and navigation rules

1. One filtered, ordered event list drives map, timeline, text alternative and playback.
2. Normalize date intervals and stable tie-breakers; uncertain overlapping dates do not imply proven order.
3. Marker selection preserves current matching visit when possible. Otherwise select first matching visit and expose dated visit chooser.
4. Selecting a different visit updates timeline, narrative, works, citations and route atomically.
5. Filter excluding selection pauses playback and chooses first remaining event. Empty result clears selection, route and panel, with clear-filters action.
6. Deep-link selection may clear incompatible filters with announcement; never silently select hidden event.
7. URL examples: `/?event=<slug>&period=<slug>&region=<slug>` and `/works/<slug>`. Validate every parameter.
8. Deliberate discrete user selections push history. Playback and continuous scrub replace history. Scrubbing commits once on release/change-end.
9. Browser back/forward restores selection/filters without starting playback or echoing another history update.
10. Unknown event link gives informative recovery rather than indefinite loading.
11. Event lacking known geographical position stays readable; no invented map coordinate.

### Persistent shell and transitions

Masthead stays outside route-keyed subtree. Route transition keys use pathname, not query string/hash. Event selection/search/filter changes never trigger page exit/entry.

Use brief interruptible fade/vertical transition. Incoming page becomes usable immediately; outgoing frozen content becomes inert and aria-hidden. Do not queue navigation behind exit animations.

Capture outgoing route element/location together; never render new route under old animation key. Rapid navigation discards obsolete transitions. Use explicit tests for old/new content mismatch.

Use React Router data mode (`createBrowserRouter` + `RouterProvider`), not framework mode. Data mode provides `<ScrollRestoration>`: set `getKey` to the pathname so journey query changes keep position; it restores on POP, resets on pathname PUSH and honors anchors. Confirm in the Phase 2 spike that v8 keeps this behavior; hand-roll restoration only if it does not.

On route change update document title and focus mounted heading; on event change retain control focus and announce concise selection. Use `scroll-margin-top` so persistent masthead does not obscure target.

### Persistence contract

Namespaced keys, e.g. `rizal:study:v1`, `rizal:dilemmas:v1`, `rizal:preferences:v1`. Store schema version, content version and update time. Validate read values and bound payload size. Catch blocked storage, quota and malformed JSON; continue in memory and explain persistence unavailable.

Store answer drafts and authoritative result summaries; never trust cached score as server input. Reconcile content revisions by stable IDs, retaining recoverable drafts where possible. Clear only feature keys after explicit reset; do not clear unrelated browser data.

Optional local nickname omitted initially. No cross-device sync or personal information collection.

## 4. Map rendering and geographical data

### Choice and alternatives

MapLibre GL JS with custom style and self-hosted Natural Earth vector geometry is recommended. Supports native camera, GeoJSON layers, clustering and map-anchored routes without paid provider.

| Approach | Evaluation |
| --- | --- |
| Natural Earth geometry + MapLibre | Best initial atlas fit; public domain; no API key; controllable styling |
| Hosted vector tiles | Potential later street detail; provider terms/quotas/attribution need separate approval |
| Antique raster image | Only if rights-cleared and properly georeferenced; not necessary for initial release |
| Supplied static SVG | Visual reference only; pixel pins do not become authoritative coordinates |
| Leaflet | Viable alternative, but MapLibre better matches map-native route/camera requirements |

Do not use MapLibre demo tiles or OSM community tile infrastructure as assumed unlimited production hosting.

### Basemap and layers

- WGS84 coordinates, GeoJSON `[longitude, latitude]`.
- Generalized modern land/coastline/lake geometries; no claimed nineteenth-century boundaries.
- No modern political boundaries by default.
- Paper water, muted sepia land, thin outlines, sparse labels and static graticule.
- Land and water fills differ by only 1.20:1, so the coastline stroke carries the boundary: use `--color-muted` (4.54:1 on land, 5.46:1 on water) or darker.
- Atlas max zoom chosen to match coastline generalization; no false street-level detail.
- Geometry pipeline: Natural Earth 1:50m land/coastline/lakes worldwide plus 1:10m clipped to the Philippines, simplified with mapshaper to the transfer budget. Verify small-island visibility.
- Sparse place labels and cluster counts are MapLibre symbol layers, which need glyphs: generate self-hosted glyph PBFs at build time for one font, ranges 0–255 and 256–511 (covers Spanish/Filipino diacritics). No remote glyph provider.
- Decorative north compass; disable rotation/pitch or bind compass orientation accurately.
- Always-visible “Modern generalized coastlines; not nineteenth-century political boundaries.”
- Courtesy credit “Made with Natural Earth” plus full reference record, even though license does not require credit.

Layer order:

1. Background/water.
2. Land/lakes.
3. Coastlines.
4. Graticule and sparse labels.
5. Journey connections.
6. Clustered places and counts.
7. Selected place/arrival highlight.

### Map functionality

- Pan, zoom, reset extent.
- Fit selected route or visible events with side-panel-aware padding (desktop).
- Fullscreen when supported; hide or explain unsupported capability.
- Marker and cluster selection.
- Region and historical-period filtering.
- Place visit chooser for repeated visits.
- Keyboard-accessible controls plus complete chronological/place list.
- Touch-friendly cooperative gestures; map should not trap normal page scrolling.
- Reduced-motion jump/short fade instead of flight.
- Selected marker ring plus text; no color-only state.
- Map controls and legend sit on `--color-surface` chips: `--color-control-border` on map land is 2.87:1, below the 3:1 non-text minimum.
- GPU/style/source failure → visible error, retry and text alternative.

Aggregate events into one feature per place. Cluster distinct nearby places; repeated visits at same coordinate remain one place with dated visit list. Do not add dozens of overlapping markers for one city.

### Map lifecycle

One instance per mounted journey route. Stable ref; update sources/layers/filters, not constructor, on selection. `ResizeObserver`/map resize handles layout changes. Dispose on route exit; preserve state, not hidden GPU contexts.

MapLibre v6 requires ESM named/namespace imports, local CSS, explicit bundler-emitted worker URL before construction, and WebGL2. Catch GPU initialization errors, context loss and failed asset requests. CSP should permit same-origin worker without needless `unsafe-eval` or wildcard exceptions.

### Route evidence model

Each segment connects departure and arrival events, with their visit IDs where relevant.

| Class | Display |
| --- | --- |
| Documented path geometry | Solid line, cited path evidence and precision |
| Documented stop sequence, approximate connecting geometry | Dashed line, explicit “Illustrative connection between documented stops” |
| Verified endpoints only with documented journey relationship | Dashed connection, intermediate path unknown |
| Unverified journey relationship | Do not publish segment |

Endpoint evidence does not establish exact route, transport method or departure date. Do not infer intermediate stops from intersected geography. No automatic direct routes that bypass filtered-out stops as though documented shortcuts.

Handle antimeridian crossing with split/unwrapped coordinates and short-span fit bounds, not an accidental 350-degree camera sweep.

### Native ink animation

Use fixed validated GeoJSON route source and map-native line layer. Prototype `lineMetrics` + `line-progress` reveal mask via paint expression; update reveal threshold imperatively, not React state per frame. For multipart or unsupported cases, use bounded precomputed coordinate slicing and throttled `setData`, measured against worker overhead.

Illustrative lines stay dashed during/after reveal. Zero progress hides layer; avoid invalid one-point LineString used in simplistic examples. Stop RAF immediately on pause/unmount/new selection. Reveal cannot overwrite segment evidence classification.

SVG `pathLength` is reserved for compass/divider/other decorative drawings, never independent screen-space approximation of a geographical route.

## 5. Guided journey and timeline

### Timeline

Full 1861–1896 span with:

- Ordered event milestone buttons with year labels and chapter grouping.
- Native labeled `<input type="range">` scrubber mapped to ordered events (keyboard-operable by default); commits on change-end.
- Previous/next, active milestone, automatic horizontal reveal.
- No separate year select or event select: milestones, scrubber, previous/next and the list view already cover navigation.
- Period filtering, current event count, playback progress and speed.
- Reading/list view as equivalent primary navigation.
- Focus and selection distinct; focus movement alone does not unexpectedly start travel.

Proposed period labels: early life, Philippine education, international studies/travels, literary/reform activities, return, Dapitan exile, trial/martyrdom. Periods may overlap historically; normalized event-period associations preserve that instead of forcing inaccurate exclusive ranges.

### Playback state machine

```text
idle
  → playing/transit
  → playing/reading
  → next transit
  → completed

playing/transit or playing/reading
  → paused
  → resume same stage with remaining progress

manual selection
  → cancel prior stage
  → selected event, paused
```

All playback requires explicit Play. Controls: play/pause, previous/next, restart, speed (initially 0.5×/1×/1.5×/2×), event number and progress.

For segment playback:

1. Highlight departure and show “Travelling to…” destination.
2. Draw selected verified/illustrative connection with correct legend.
3. Move camera with panel-aware framing.
4. Emphasize destination marker.
5. Commit destination event atomically to timeline and dispatch.
6. Allow reading dwell before next event.

For events without evidenced travel segment, advance event and location without inventing route.

Reading dwell proposal: `clamp(8 s, summary word count / 180 × 60 s, 20 s)`, divided by selected speed. Base it on the dispatch summary shown during playback, not the full narrative: a 250-word narrative would dwell about 83 s, and ~40 events would play for 45+ minutes. The full narrative is read by pausing or opening the full dispatch. Validate with real content and classroom use. Users can pause indefinitely.

### Cancellation

- One owner for dwell timer, RAF and camera completion callbacks.
- Increment generation token on new command; every callback checks token.
- `map.stop()` plus canceled frames/timers/listeners on interruption.
- Pause on manual marker/timeline/year/filter/route/gesture action, detail opening, route navigation and hidden tab.
- Pause preserves stage/progress; selecting another event discards prior transit.
- Resume uses remaining transit/dwell rather than restarting full interval.
- No background catch-up when tab becomes visible; user resumes.
- Reduce-motion setting change during playback immediately cancels geographical animation.
- No autoplay audio, background music, forced camera movement or decorative looping.

Filtered playback explicitly says it covers filtered event set. Do not imply comprehensive itinerary.

## 6. Visual design system and responsive layouts

### Reference-derived identity

Supplied HTML uses 1440px publication width, 54px desktop gutters, double masthead rules, 27px serif brand, 48px compact headline, parchment atlas frame, wide map/fixed 280px panel, burgundy pins, fine geographical grid, six sample milestones and three lower editorial columns.

Preserve publication structure, not static defects: actual responsive menu, readable metadata, real links, full citation fields, region controls, complete events and inline mobile dispatch strip. Static sample historical content remains unverified.

### Color tokens

```css
:root {
  --color-paper: #F2EDE2;
  --color-parchment: #EAE2D2;
  --color-surface: #F5EFE4;
  --color-burgundy: #762930;
  --color-burgundy-dark: #591C24;
  --color-ink: #27231E;
  --color-muted: #65584A;
  --color-sepia: #8B795E;
  --color-border: #AA9A82;
  --color-border-light: #D5C7B3;
  --color-map-land: #E0D0B4;
  --color-map-water: #EEE4CF;
  --color-control-border: #89765F;
}
```

Calculated contrast for solid colors:

| Foreground | Paper | Parchment | Surface | Rule |
| --- | --- | --- | --- | --- |
| Ink | 13.37:1 | 12.12:1 | 13.64:1 | Body/headings |
| Muted | 5.90:1 | 5.35:1 | 6.02:1 | Secondary small text |
| Burgundy | 8.44:1 | 7.66:1 | 8.61:1 | Links/active/focus |
| Sepia | 3.60:1 | 3.27:1 | 3.67:1 | Decoration or qualifying large text only |
| Border | 2.35:1 | 2.13:1 | 2.40:1 | Decorative dividers only |
| Control border | 3.73:1 | 3.38:1 | 3.81:1 | Necessary interactive boundaries |

Surface text on burgundy gives 8.61:1. Actual rendered textures, marker colors, focus/disabled/hover combinations still require testing.

Map fills (calculated 2026-12-03):

| Foreground | Map land | Map water |
| --- | --- | --- |
| Ink | 10.29:1 | 12.36:1 |
| Muted | 4.54:1 | 5.46:1 |
| Burgundy | 6.50:1 | 7.81:1 |
| Sepia | 2.77:1 | 3.33:1 |
| Control border | 2.87:1 (fails 3:1) | 3.45:1 |

Map labels use ink or burgundy; controls and legend sit on surface chips; coastlines use muted or darker (Section 4).

### Typography

Three self-hosted families proposed:

- Playfair Display: masthead and headings, 26–30px brand, 32–48px h1, 26–32px h2.
- Source Serif 4: narratives, 18px body at 1.6–1.7 line-height; dispatch 16–17px.
- Inter: controls 14px, metadata 12–13px, tabular date numerals.

Use system monospace for archival IDs. Defer Cormorant Garamond and IBM Plex Mono unless they materially improve design. Verify actual font files/licenses before shipping; retain notices. WOFF2, limited weights, Spanish/Filipino character coverage, `font-display: swap`, sensible fallback.

Reading measure 60–72 characters, no narrow-screen justification. Drop caps only selected literary introductions. Use correct language tags on Spanish and Tagalog excerpts, with edition/translator.

### Layout tokens

- Spacing 4/8/12/16/24/32/48/64px.
- Max content 1440px; desktop gutters 40–54px, tablet 24px, mobile 16px.
- Desktop 12-column grid, approximately 9 map / 3 dispatch columns.
- Thin 1px rules and 3px double rules.
- Radius 0px default, maximum 4px where useful.
- Preferred control target 44×44px.
- Stable scrollbars, explicit image dimensions/aspect ratios.
- Lightweight low-opacity local texture, no pointer capture or animated grain.

### Desktop wireframe — target 1440×900

```text
╔══════════════════════════════════════════════════════════════════════╗
║ RIZAL REIMAGINED     JOURNEY BIOGRAPHY WORKS STUDY DILEMMAS REFERENCES║
║ THE LIFE, WRITINGS & LEGACY OF JOSÉ RIZAL                             ║
╟──────────────────────────────────────────────────────────────────────╢
║ THE HISTORICAL ATLAS                                    1861–1896   ║
║ A Life Beyond Borders                                              ║
║ One compact editorial introduction                                 ║
╔══════════════════════════════════════════════════════════════════════╗
║ Dispatches from Abroad   [period filters →] [Region ▾] [Text view]   ║
╟────────────────────────────────────────────────┬─────────────────────╢
║                                                │ SELECTED DISPATCH   ║
║           INTERACTIVE WORLD ATLAS               │ title / date        ║
║           muted coastlines and graticule        │ place / period      ║
║           burgundy pins and route               │ significance        ║
║                                   + − reset    │ narrative / image   ║
║ compass                       fit / fullscreen  │ works / sources     ║
║ attribution and coastline disclosure            │ Read full dispatch  ║
╟────────────────────────────────────────────────┴─────────────────────╢
║ CHRONOLOGICAL INDEX     ●────●────●────●────●────●                    ║
║ prev play next         year/event controls / active event            ║
║ restart speed          scrub / progress / event count                ║
╚══════════════════════════════════════════════════════════════════════╝
║ Biography column          Literary column          Study column     ║
╚══════════════════════════════════════════════════════════════════════╝
```

Combined masthead/introduction target about 180–220px at 900px viewport height. Map begins above fold, approximately 400–480px tall. No rigid viewport fit that clips text on 1024×768; natural page scroll allowed.

At 1024px retain readable 260–280px dispatch where possible, wrap secondary toolbar row and collapse navigation before overlap. At 768px use a full-width map with inline dispatch below it.

### Mobile wireframe — target 375×812

```text
┌─────────────────────────────────┐
│ Rizal Reimagined          Menu  │
│ THE HISTORICAL ATLAS            │
│ A Life Beyond Borders          │
│ Dispatches from Abroad         │
│ [All] [Early life] [Travels] →  │
│ [Region ▾] [Chronological list] │
├─────────────────────────────────┤
│                                 │
│            TOUCH MAP            │
│                           + −   │
│                      reset fit  │
│ compass                         │
│ attribution                     │
├─────────────────────────────────┤
│ Dispatch: date · place          │
│ Selected event / Open details   │
├─────────────────────────────────┤
│ ← milestones / years →          │
│ prev  Play  next  speed restart │
│ Event count / progress          │
└─────────────────────────────────┘
  Module links and reading below
```

Map target 300–380px depending available viewport height. Period filters and timeline scroll horizontally; entire page must not overflow horizontally.

Mobile dispatch is an inline strip directly below the map frame, as in the wireframe, not an overlay sheet: date, place, title, one-line summary and “Read full dispatch”. It never covers pins, controls or attribution. (An overlay sheet capped at 40–45% of a 300–380px map would give ~150px of reading space while hiding pins.) The strip is a named region updated with a polite announcement.

Full dispatch reading dialog is a modal, with Escape, focus containment and focus return. Mobile navigation may be modal with same proper focus behavior.

### Shared components and route treatment

- Persistent masthead with actual links, active underline, skip link.
- Rectangular filter buttons using pressed-state semantics.
- Dispatch with ordered hierarchy, real date precision, sources and related works.
- Timeline as ordered list plus labeled native navigation inputs.
- Historical image with alt/caption/rights, reserved dimensions, fallback if unavailable.
- Literary columns desktop, single reading column mobile.
- Quiz question/options/input/progress, feedback and results.
- Dilemma chapters with explicit hypothetical label and sourced historical comparison.
- Bibliography as archival rows, not generic card gallery.
- Visible errors and recovery actions; no endless spinner masking failure.

### Route content plans

| Route | Content and interactions |
| --- | --- |
| `/` | Map, filters, dispatch, timeline, playback, text alternative, quick module links |
| `/biography` | Family/childhood/education/reform/exile/trial/martyrdom chronology; expandable narratives; map deep links |
| `/works` | Five required works, categories/tabs, summaries, themes, character allegories, chapter guides, lawful excerpts and reading dialog |
| `/works/:id` | Shareable individual work context, edition/translation metadata and relevant journey links |
| `/study` | Guides, chapter breakdowns, MCQ/identification banks, local drafts, API scoring/explanations, discussion/relevance/team reflection content |
| `/dilemmas` | Scenario index, branching chapter experience, hypothetical consequences, actual-history comparison, reflection and reset |
| `/references` | Search/type/subject/rights filters, stable source anchors, image/map/font credits |
| Unknown path | Archival 404 with journey/back recovery |

## 7. Motion and asynchronous state system

### Official research findings

Inspected official React animation, AnimatePresence, layout, SVG, useScroll, reduced motion, LazyMotion, bundle-size and useAnimate documentation. Inspected source of official shared-layout tabs example.

Adapt useful patterns, not sample aesthetics:

- Shared `layoutId` underline → stable active navigation/filter cue.
- Keyed presence → compact dispatch/question/chapter content replacement.
- Variants/stagger → group-level hierarchy without animating every paragraph.
- `useScroll` → biography reading progress, not camera-scroll hijacking.
- SVG path drawing → decorative ink dividers/compass only.
- Scoped `useAnimate` → cancelable local sequence only when declarative animation insufficient.

No Motion+ subscription, paid example pack, paid counter or redundant animation package.

### Global setup

Use supported `motion/react` APIs after version check. Evaluate `motion`, but prefer lightweight `m` components from `motion/react-m` under `LazyMotion strict` for bundle control. Do not render full `motion.*` inside strict LazyMotion.

This design uses `layout`/`layoutId`; `domAnimation` alone does not include layout features. Use asynchronously loaded `domMax` or a proven scoped feature arrangement. Do not claim layout support from a feature bundle lacking it. Motion loading must not leave important content initially invisible.

Wrap in `MotionConfig reducedMotion="user"` with common easing `[0.22, 1, 0.36, 1]`. Also use `useReducedMotion` for map/timer/auto-scroll/counter logic not governed by Motion transforms.

### Inventory

| Component / purpose | API | Timing | Reduced-motion alternative |
| --- | --- | --- | --- |
| Route transition: orient page change | AnimatePresence, opacity, small y | Exit ~100ms, enter 250–300ms; incoming not delayed | Immediate update or ≤100ms fade |
| Editorial section hierarchy | variants, stagger, whileInView | 400–500ms group entrance, 40–60ms child stagger | Visible/static; no stagger |
| Active nav/filter: preserve selection context | LayoutGroup, layoutId | 150–250ms | Immediate underline/selection |
| Dispatch update: indicate changed record | Keyed AnimatePresence | 180–250ms, y 4–8px | Short fade; reserve layout |
| Historical image: reveal loaded media | opacity, optional restrained clipping | 350–450ms | Immediate loaded image |
| Biography progress | useScroll, useTransform; optional useSpring | Scroll-linked transform | Static progress/reading structure |
| Ink divider | scaleX with originX 0 | 300–450ms | Static rule |
| Decorative SVG ink | pathLength | 400–600ms | Completed path |
| Map camera | MapLibre camera APIs | 800–1400ms | `jumpTo`/immediate fit |
| Travel connection reveal | MapLibre line layer + controller | 1200–2000ms | Fully visible static connection |
| Playback progress | useMotionValue/useTransform or direct controller | Actual elapsed dwell/transit | Discrete completed/current event |
| Quiz question direction | AnimatePresence/custom variants | 180–250ms | Fade/immediate |
| Selected quiz answer | layout/layoutId, color/border | 120–180ms | Immediate border/check text |
| Score reveal | useMotionValue, transform/rounded display | 400–600ms once | Final number |
| Dilemma chapter transition | Keyed presence, grouped reveal | 250–350ms | Immediate/fade |
| Menu/modal | Presence, opacity/small translation | 180–250ms | Immediate/fade |
| Button microinteraction | whileHover/whileTap where useful | 120–180ms, no bounce | Color/border only |
| Compass loader | Small transform animation only while busy | Restrained slow cycle | Static compass + status |
| Skeleton | Static shapes or mild opacity | Only real pending state | Static placeholders |

`useSpring` remains optional, e.g. subtle reading progress smoothing; no dependency on bounce. `useAnimate` is optional for genuinely complex local sequences, not a second playback scheduler. Do not add hooks merely to tick API inventory.

### Proposed reusable motion components

```text
components/motion/
  MotionProvider.tsx
  PageTransition.tsx
  EditorialReveal.tsx
  StaggerContainer.tsx
  InkUnderline.tsx
  ImageReveal.tsx
  AnimatedDivider.tsx
  AnimatedCounter.tsx
  CompassLoader.tsx
  MotionSkeleton.tsx
  variants.ts
```

Map animation controller stays in journey feature, not generic DOM-motion components.

### Loading and failure behavior

| Resource | Pending state | Failure/empty recovery |
| --- | --- | --- |
| App initialization | Minimal status only when genuinely unusable | Error boundary and reload/retry |
| Route chunk | Existing shell plus matching route skeleton | Retry chunk load/reload with preserved URL |
| Map style/geometry | Parchment grid placeholder, “Unfolding the historical atlas…” | Atlas unavailable, retry, chronological list |
| Journey data | Snapshot if available; otherwise panel/timeline skeleton | Retain edition, explain unavailable refresh; clear filters on zero results |
| Biography | Reserved timeline/image/text skeletons | Retry records, link to journey |
| Works | Editorial column placeholders | Retry or no matching works with clear filters |
| Study | Question/options/progress skeleton | Preserve draft, retry evaluation, explain service status |
| Dilemmas | Chapter/choice placeholders | Retry, recover saved valid node or restart |
| References | Bibliography row placeholders | Retry or no search results with clear-search action |
| Images | Reserved dimensions and neutral placeholder | Captioned unavailable asset; surrounding narrative usable |

No artificial loading delays. Distinguish initial loading, code loading, map loading, partial data, background refresh, empty results and errors. Existing content stays visible during refresh. Snapshot is not mislabeled live API success.

Use `aria-busy` on relevant region and polite status labels; do not reannounce skeleton frames or score ticks. Success states include scored result, valid persisted progress, completed scenario and meaningful selected event.

### Reduced motion and performance

- No unnecessary flights, progressive geographic route animation, pulsing, parallax, smooth auto-scroll or animated counters.
- Explicit guided playback may still advance discrete events after reading time; no automatic movement sequences.
- Stop frames/timers when hidden, paused, unmounted or superseded.
- Transform/opacity preferred; clip only if measured inexpensive.
- No continuous React state per animation frame.
- Avoid animating map container layout/scale; it can blur canvas and trigger resize work.
- Offscreen content reveals once; no endless replay loops.
- Use proper cleanup even where library handles unmount, including listeners outside React.

## 8. Database architecture

### Principles

Normalized PostgreSQL, stable IDs/slugs, explicit relationships, no account tables. Content metadata may use JSONB only for genuinely structured documents/geometry, not as substitute for relational citations, question options or graph edges.

Use UUID keys or stable content IDs selected consistently; unique immutable slugs for public URLs. Seed IDs remain stable across releases. Prefer PostgreSQL date values/parts, not JS timestamps for historical dates.

### Core entities

| Entity | Key fields / constraints |
| --- | --- |
| `content_release` | Single current-release row: version, schema_version, reviewed_at, published_at; API/snapshot version. Content rows are not versioned per release; seeds upsert by stable ID |
| `locations` | id, slug unique, display_name, historical_name, modern_name, region, longitude/latitude, coordinate_precision, significance |
| `historical_periods` | id, slug unique, title, description, display_order; date spans descriptive, not exclusive |
| `historical_events` | id, slug unique, title, date parts/precision, significance, summary, narrative, verification_status |
| `event_periods` | event_id/period_id composite PK |
| `event_locations` | event_id/location_id/role composite key; primary/related role |
| `location_visits` | id, location_id, date interval/precision, evidence status; one city can have many visits |
| `visit_events` | visit_id/event_id composite PK |
| `journey_segments` | id, departure_event_id, arrival_event_id, departure_visit_id/arrival_visit_id optional, geometry, geometry_class, method nullable, evidence_status |
| `historical_sources` | id, slug unique, type, title, author/institution, publication metadata, URL/identifier, access date, rights metadata |
| `event_sources` | event_id/source_id/claim_key/locator composite uniqueness; relationship to exact claim |
| `location_sources` / `visit_sources` / `segment_sources` | Evidence-specific joins with locator and supported claim |
| `historical_claim_variants` | id, event_id, claim_key, alternative_text, source_id, locator, review_note, disposition |
| `literary_works` | id, slug unique, title, genre, publication precision, summaries, themes, significance |
| `literary_editions` | id, work_id, language, translator, edition/publication details, source_id, rights_status, excerpt/fulltext permission |
| `work_sections` | id, work_id, edition_id optional, chapter/section number, title, summary, character/theme analysis |
| `work_sources` / `section_sources` | Source joins with locator/claim |
| `event_literary_works` | event_id/work_id/relation composite PK; writing/publication/discussion distinguished |
| `media_assets` | id, local_path, source_id, creator, historical date/precision, alt, caption, license, rights_url, attribution, dimensions |
| `event_media` / `work_media` | Ordered media associations |
| `study_guides` | id, slug, title, structured content, topic/work relation, verification status |
| `guide_sections` | id, guide_id, position, kind, heading, body; guide/reflection/discussion/relevance content |
| `guide_sources` | Guide/source/locator/claim association |
| `quizzes` | id, slug, title, topic, content_version, published |
| `quiz_questions` | id, quiz_id, kind, prompt, explanation, position, points |
| `quiz_options` | id, question_id, label, position, correct flag; correct field server-only |
| `identification_answers` | id, question_id, accepted_answer, normalized_answer unique per question |
| `question_sources` | question_id/source_id/locator; supports answer and explanation |
| `dilemma_scenarios` | id, slug, title, context, start_node_id, actual_history, hypothetical disclaimer, version. `start_node_id` and `dilemma_nodes.scenario_id` reference each other: make `start_node_id` a `DEFERRABLE INITIALLY DEFERRED` FK set inside the seed transaction |
| `dilemma_nodes` | id, scenario_id, type, title, narrative, reflection, terminal flag |
| `dilemma_choices` | id, scenario_id, from_node_id, to_node_id, label, hypothetical_consequence, position |
| `scenario_sources` / `node_sources` | Context/actual history evidence, not invented hypothetical source claims |

No quiz attempt, visitor progress, user, session, password or registration tables. Optional deployment migration metadata is operational, not visitor identity.

### Historical date model

For event/visit/work/media dates, support:

- Start year required when known; month/day nullable.
- End year/month/day nullable, independently precise.
- Precision enum: day, month, year, range, approximate, unknown, with separate approximate qualifier where needed.
- Original source date wording and display label.
- Calendar note when historical source uses different dating convention.
- Derived earliest/latest bounds for filtering/sort, explicitly not asserted exact dates.

Examples: year-only 1887 displays “1887,” never “1 January 1887.” A source-attested month range displays month range. Unknown date remains unknown, not generated January 1. Day requires month/year; month requires year; validate real calendar dates. End cannot precede start where comparison is determinate.

Use date-only serialization strings/parts, not `new Date()` timezone conversion that shifts historical day. Test historical years and uncertain intervals.

### Integrity and indexes

- Foreign keys throughout; constrained deletes, avoid cascades erasing source history silently.
- Coordinates: both present or both absent; longitude [-180,180], latitude [-90,90].
- At most one primary event location; related locations can be multiple.
- Same location can have overlapping/different documented visits.
- Segment endpoints distinct; evidence classification required; geometry valid LineString/MultiLineString if present.
- Transport/departure claims nullable unless sourced.
- Event publication gate requires reviewed status and cited factual claims.
- Quiz option belongs to submitted question, question belongs to quiz; exactly one correct MCQ option initially.
- Identification accepts curated aliases, not fuzzy grading that might accept wrong names.
- Choice endpoints must belong to same scenario; composite foreign keys enforce scenario membership.
- Seed validator checks start node, reachable nodes, valid terminal nodes and absence of unintended cycles.
- Index FK columns, event date bounds/order, period joins, location region, visits by location/date, work genre, source type/title.
- References search starts with normalized PostgreSQL text search and bounded query; add GIN only after query/size review.
- Paginate lists; aggregate relationships in bounded queries instead of N+1.
- Use EXPLAIN ANALYZE on realistic seeded volume before claiming efficiency.

### ER diagram

```mermaid
erDiagram
    HISTORICAL_EVENTS ||--o{ EVENT_PERIODS : categorized
    HISTORICAL_PERIODS ||--o{ EVENT_PERIODS : includes
    HISTORICAL_EVENTS ||--o{ EVENT_LOCATIONS : occurs_at
    LOCATIONS ||--o{ EVENT_LOCATIONS : places
    LOCATIONS ||--o{ LOCATION_VISITS : revisited
    LOCATION_VISITS ||--o{ VISIT_EVENTS : contains
    HISTORICAL_EVENTS ||--o{ VISIT_EVENTS : belongs_to
    HISTORICAL_EVENTS ||--o{ JOURNEY_SEGMENTS : departure
    HISTORICAL_EVENTS ||--o{ JOURNEY_SEGMENTS : arrival
    HISTORICAL_EVENTS ||--o{ EVENT_SOURCES : supported
    HISTORICAL_SOURCES ||--o{ EVENT_SOURCES : cites
    JOURNEY_SEGMENTS ||--o{ SEGMENT_SOURCES : supported
    HISTORICAL_SOURCES ||--o{ SEGMENT_SOURCES : cites
    HISTORICAL_EVENTS ||--o{ EVENT_LITERARY_WORKS : relates
    LITERARY_WORKS ||--o{ EVENT_LITERARY_WORKS : contextualizes
    LITERARY_WORKS ||--o{ LITERARY_EDITIONS : translated
    LITERARY_WORKS ||--o{ WORK_SECTIONS : divided
    HISTORICAL_SOURCES ||--o{ LITERARY_EDITIONS : identifies
    HISTORICAL_SOURCES ||--o{ MEDIA_ASSETS : attributes
    HISTORICAL_EVENTS ||--o{ EVENT_MEDIA : illustrates
    MEDIA_ASSETS ||--o{ EVENT_MEDIA : used
    STUDY_GUIDES ||--o{ GUIDE_SECTIONS : organizes
    QUIZZES ||--o{ QUIZ_QUESTIONS : asks
    QUIZ_QUESTIONS ||--o{ QUIZ_OPTIONS : offers
    QUIZ_QUESTIONS ||--o{ IDENTIFICATION_ANSWERS : accepts
    QUIZ_QUESTIONS ||--o{ QUESTION_SOURCES : explains
    HISTORICAL_SOURCES ||--o{ QUESTION_SOURCES : supports
    DILEMMA_SCENARIOS ||--o{ DILEMMA_NODES : contains
    DILEMMA_NODES ||--o{ DILEMMA_CHOICES : outgoing
    DILEMMA_NODES ||--o{ DILEMMA_CHOICES : destination
    DILEMMA_SCENARIOS ||--o{ SCENARIO_SOURCES : contextualizes
    HISTORICAL_SOURCES ||--o{ SCENARIO_SOURCES : supports
```

Diagram shows principal relationships; source/media joins listed above receive full foreign keys in actual migrations.

### Migrations and seeds

- Version-controlled forward migrations with transactional changes where supported.
- Separate development/test/production connection URLs and least-privilege roles.
- Dedicated migrator role; API read-only database role because evaluation writes nothing.
- Idempotent seed UPSERT by stable ID, in transaction, validate release and relationships first.
- Re-running seed must not duplicate records or silently delete omitted rows.
- Explicit reviewed content withdrawal rather than broad destructive reseed.
- Rebuild snapshot from exact release data; validate against shared response schemas.
- Fresh-database migration test plus repeated-seed equivalence test, on a disposable Docker `postgres:<Neon's major version>` container.
- Backup before production migrations; rollback may require compatible code/data restoration, not blindly executing destructive down migrations.

## 9. Public backend API

### Endpoint contract

All educational content public. No mutation endpoints for historical content. API version `/api/v1`; health unversioned as specified.

| Method/path | Purpose |
| --- | --- |
| GET `/api/v1/journey` | Bounded essential initialization dataset with events, locations, visits, periods, segment summaries and cited source records |
| GET `/api/v1/locations` | Filtered location list |
| GET `/api/v1/locations/:id` | Location, visits and related event summaries |
| GET `/api/v1/events` | Chronological list; period, region, location, date and text filters |
| GET `/api/v1/events/:id` | Full dispatch with works, media, citations |
| GET `/api/v1/periods` | Ordered period definitions |
| GET `/api/v1/journey-segments` | Journey segments; filters and evidence classification |
| GET `/api/v1/works` | Work index with genre/search filters |
| GET `/api/v1/works/:id` | Work detail, editions, sections, context and citations |
| GET `/api/v1/study-guides` | Guides/sections with topic/work filters |
| GET `/api/v1/quizzes` | Available quiz metadata |
| GET `/api/v1/quizzes/:id` | Public prompts/options; no answer keys |
| POST `/api/v1/quizzes/:id/evaluate` | Validate/evaluate against authoritative content, return explanations |
| GET `/api/v1/dilemmas` | Scenario metadata |
| GET `/api/v1/dilemmas/:id` | Reviewed scenario graph and evidence |
| GET `/api/v1/references` | Searchable, filterable bibliography and attribution |
| GET `/health` | Liveness without revealing secrets |
| GET `/ready` | Optional readiness, bounded database check and 503 if unavailable |

IDs/slugs resolved consistently; schema must document exact accepted form. Segment list must not imply every event pair has a travel segment.

Build order: endpoints the UI consumes first (`/journey`, `/events/:id`, works, study guides, quizzes, evaluate, dilemmas, references, health). `/locations`, `/locations/:id`, `/events` list, `/periods` and `/journey-segments` overlap with the bootstrap and are built after the modules work.

### Query/response rules

- Zod validates route parameters, query filters and JSON bodies.
- Reject unsupported ordering/filter values; SQL identifiers from allowlist only.
- Offset pagination (datasets are small): default limit 25, maximum 100 for lists; journey has separately bounded bootstrap scope.
- Date/year filters use interval overlap with precision-aware display.
- Search length and query complexity capped; debounce client input and abort obsolete requests.
- Return empty list as success with total/result metadata, not 404.
- Detail unknown ID returns 404; invalid input 400; unsupported content version 409; oversized body 413; rate limit 429; unavailable dependency 503; unexpected server error 500.
- Stable deterministic ordering, named fields, consistent null/omitted semantics.

Example envelope, illustrative contract only:

```json
{
  "data": [],
  "meta": {
    "schemaVersion": 1,
    "contentVersion": "reviewed-release-id",
    "source": "api",
    "limit": 25,
    "offset": 0,
    "total": 0
  }
}
```

```json
{
  "error": {
    "code": "INVALID_REQUEST",
    "message": "Submitted answers are invalid.",
    "requestId": "request-id",
    "details": []
  }
}
```

No stack traces or database internals in public responses.

### Quiz evaluation

Request contains quiz content version and unique question answers. MCQ answer uses option ID; identification uses bounded text. No client-provided score, correct flag, explanation or points accepted.

Server verifies:

1. Quiz exists and requested version matches.
2. Question IDs unique and belong to quiz.
3. Option ID belongs to corresponding question.
4. Kind matches expected question type.
5. Missing answers follow declared policy: final whole-quiz submission counts unanswered as incorrect; instant single-question check uses explicit subset mode.
6. Identification normalization is deterministic and documented: Unicode normalization, trim, whitespace collapse, case-fold; punctuation/diacritic aliases only where curated as acceptable.
7. Score denominator/points derived from authoritative questions, never number submitted.

Response gives evaluated items, accepted answer/explanation after evaluation, score, possible points, answered/total count and content version. Single-question mode identifies itself and cannot claim completed quiz.

Public educational tool is not exam security; repeated evaluations can reveal answers. Rate limits protect resources, not pretend to prevent determined answer discovery.

No attempt stored server-side. Local progress saves only after schema-valid response. On version mismatch preserve draft and offer reviewed reset/reload; on failure preserve answers and offer retry.

### Security/operations

- `helmet` or equivalent secure headers; frontend CSP handles map worker/fonts/assets.
- CORS explicit frontend production/approved preview origins; no wildcard credentials, no visitor cookies.
- CORS is browser policy, not authorization. Public endpoints still rate-limited.
- Parameterized SQL values; safe ordering identifiers.
- Small JSON limit, bounded text, request timeout, pagination caps.
- GET and evaluation rate limits configured separately. Correct proxy trust configuration; do not trust arbitrary forwarded headers.
- One-instance in-memory limiter acceptable for demo with documented reset/scaling limitation; reassess store if scaling.
- Structured request IDs/logs; redact secrets, avoid logging quiz text answers or unnecessary IP retention.
- Validate environment at startup; fail fast on missing database URL/origin configuration.
- Graceful SIGTERM: stop accepting work, drain requests and close pool.
- TLS database connection, bounded pool/timeouts/idle behavior.
- Render content safely; no unchecked `dangerouslySetInnerHTML` or popup HTML.
- No API fetch of arbitrary visitor URLs; no upload, SSRF, public admin or content-write surface.

### Cache and cancellation

Published GET responses use ETag and short public cache with appropriate stale-while-revalidate policy per endpoint. Full snapshot assets immutable/versioned. Evaluation uses `Cache-Control: no-store`.

TanStack Query keys include filters and content version. Use AbortSignal for fetch and superseded searches/details. Avoid retries on validation/404; bounded retries on transient GET failures. Evaluation retry explicit because user needs clear result state, even though server operation is stateless.

Journey bootstrap avoids full-size media and unnecessary long narratives. Full dispatch and nonessential modules load on demand; related summaries and source identifiers avoid N+1 requests.

## 10. Historical research and content governance

### Verification workflow

1. Build candidate itinerary and lifetime milestone inventory.
2. Consult primary letters/writings and credible institutional/academic references.
3. Record exact locator, quoted evidence internally, supported claim, date precision and access date.
4. Separate source transcription, editorial paraphrase and interpretation.
5. Verify coordinates independently; record whether city centroid, historical site or approximate area.
6. Record repeated visits separately; do not conflate publication place with residence or composition place.
7. Record conflicts and unresolved claims for review.
8. Review narrative, quiz answer, dilemma context and rights before publication.
9. Publish one versioned release, then generate database seeds and public snapshot from it.

No fabricated quotation, route, date, photograph, transport or source URL. Source availability or search snippets alone do not prove whole itinerary.

### Research method

Claude researches content through web search plus fetching and reading the source pages themselves (user decision 2026-12-03).

- Search results are discovery only. A claim is cited only after the source page or document has been fetched and the supporting passage read.
- Source preference: primary texts and letters (NHCP collections, digitized archives, verified public-domain editions such as Project Gutenberg), then institutional sources (NHCP, National Library of the Philippines, universities), then published scholarly biographies. Wikipedia, blogs and study-help sites are discovery only, never citations.
- Record URL, access date, locator (page/chapter/paragraph), a short supporting excerpt and the exact claim supported.
- Dates, places and itinerary order need one primary source or two independent secondary sources. Disagreements go to `historical_claim_variants`.
- Failed fetches (403, paywall, dead link) are recorded and not used as evidence.
- Claude writes narratives, guides, quiz items and dilemmas in its own words from cited sources. Quotations appear only when verified against fetched text.
- Records enter as `sourced`; the user reviews each content release and marks it `reviewed` before publication.
- Team reflections are the one exception: they must be written and approved by named team members, never generated.

### Required event fields

Title; documented date/range; precision/approximation; location and coordinate precision when relevant; significance; concise and full narrative; period associations; related works with relationship; media where lawful; claim-level sources; verification status; review notes.

Verification states: candidate, sourced, reviewed, disputed. Normal published release includes reviewed content; disputed claims appear only with explicit editorial treatment and both accounts. Candidate/unverified development records never silently enter public snapshot.

### Sources inspected and limits

| Source | Inspected evidence / use | Limitation |
| --- | --- | --- |
| NHCP National Memory Project José Rizal collection | Catalog for original poem/manuscript, letters, travels and scholarship | Catalog presence does not mean full book read or asset licensed |
| NHCP `Mi Ultimo Adios (Original Copy)` record | Describes poem written before execution, 14 stanzas, date 1896 | Does not by itself establish exact composition day or any translation rights |
| NHCP `Jose Rizal: Letters with Family members` record | Describes >200 letters, 1876–1896, 2011 publication | Letters themselves not yet read; locators and editorial rights still needed |
| NHCP biographical marker record | Text states birth 19 June 1861 and execution 30 December 1896 | Marker is in Brampton, Canada; its installation location is NOT evidence Rizal visited Brampton |
| NHCP main-site article request | Server returned 403 | Not used as verified evidence |
| Search results for travels/publications | Candidate discovery only | Snippets not seed citations or proof; conflicting claims must be checked |

Useful inspected URLs:

- https://memory.nhcp.gov.ph/featured-collections/jose-rizal/
- https://memory.nhcp.gov.ph/collection-view/?id=71607
- https://memory.nhcp.gov.ph/collection-view/?id=58432
- https://memory.nhcp.gov.ph/historical-sites/jose-rizal-1861-1896-11/

No complete historical event dataset has been researched, reviewed or seeded. Birth/death dates have institutional marker support; locations/full narratives still need dedicated claim evidence.

### Candidate research inventory

Not a verified itinerary and not a list to seed automatically:

- Philippines: Calamba, Manila, Dapitan; distinguish specific historical sites from city centers.
- Europe: Madrid, Barcelona, Paris, Berlin, Heidelberg, Ghent; investigate other documented stops through reliable sources.
- Asia: Hong Kong and additional documented transit/study visits.
- America: research documented visit/travel records and precise stop sequence rather than infer from general continent requirement.
- Education, reform organizations, publication milestones, exile, trial and martyrdom.

All six life-period groups must have reviewed content before complete release. Final number of places/events follows evidence; no arbitrary fabricated completeness quota.

### Works and translations

Required:

1. Noli Me Tángere.
2. El Filibusterismo.
3. Mi Último Adiós.
4. Sobre la Indolencia de los Filipinos.
5. Filipinas Dentro de Cien Años.

For each: verified title/publication date precision, genre, synopsis, themes, significance, source references and related events. Novel guides add chapter summaries and clearly labeled interpretive character allegories.

Spanish originals and English/Tagalog translations are separate editions. Record translator, publication year, jurisdiction-relevant rights and specific text source. An original work being public domain does not automatically clear modern translation, scan or editorial notes.

Prefer verified public-domain editions and translations; verify names/edition before quoting. If lawful full text unavailable, do not substitute invented translation; flag missing edition and obtain rights or another verified edition. Do not declare multilingual requirement complete until all three versions are lawful and reviewed.

Candidates to verify first: Charles Derbyshire's English translations (“My Last Farewell”; *The Social Cancer*, 1912; *The Reign of Greed*, 1912) and Andrés Bonifacio's Tagalog translation of Mi Último Adiós (“Huling Paalam”). Confirm edition text, translator attribution and public-domain status before use.

### Media and attribution

Every asset: creator if known, historical date/precision, collection/source URL, rights statement/license, rights URL, attribution, modification/derivative notes, alt text and caption. Distinguish photograph of memorial from nineteenth-century photograph.

Archive footer “public domain unless otherwise stated” is a starting point, not blanket clearance for every third-party item. Follow asset-level conditions. Do not scrape/download whole archives, hotlink uncontrolled heavy scans or generate fake historical photographs.

Natural Earth data terms explicitly public domain; courtesy attribution retained. Original HTML SVG geography provenance unknown: do not reuse as licensed basemap.

Team reflections require actual author attribution and approval. Until supplied, keep as missing curated content, not invented team opinions. Modern relevance pieces must distinguish present-day interpretation from Rizal quotation or historical fact.

### Dilemmas and educational validity

Each scenario contains sourced context, explicit hypothetical choices/consequences, historical comparison, reflection prompts and restart. Do not put fabricated first-person quotations in Rizal's voice or claim hypothetical branches caused actual events.

Quiz answer/explanation citations point to specific evidence; identification aliases are reviewed. Contemporary discussion prompts have no falsely scored single ideological answer.

## 11. Testing, accessibility and performance

### Test architecture

| Layer | Tool | Coverage |
| --- | --- | --- |
| Pure logic | Vitest | Date precision/order, reducer/selectors, filter rules, route evidence, persistence, scoring normalization, graph validation |
| UI behavior | RTL + user-event | Navigation/dialogs/mobile dispatch strip, timeline controls, loading/error/empty/success, quiz/dilemma interactions |
| API | Supertest | Schema validation, response contracts/status, scoring, CORS/headers/rate limits, no content writes |
| Database | Vitest + disposable PostgreSQL | Migrations, repeated seeds, FKs/checks, parameterized repositories, search/filter ordering |
| Full visitor journeys | Playwright | Actual MapLibre/WebGL rendering, cross-route behavior, mobile/touch, persistence, public access |
| Accessibility | Automated browser audit plus manual checks | Keyboard, focus, screen-reader semantics, contrast, zoom, reduced motion |
| Visual/performance | Playwright screenshots, Lighthouse, browser profiler | Editorial consistency, responsive behavior, startup and interaction costs |

Unit mocks of MapLibre do not prove map works. E2E must include actual rendering with deterministic local map assets and at least one real-device/manual check.

### Required scenarios

- [ ] Timeline event updates marker, route, dispatch, works and citation.
- [ ] Marker selects valid event and dated multiple-visit chooser.
- [ ] Filtering excludes selection deterministically; no-result clears state and offers recovery.
- [ ] Year-only/approximate dates remain correctly labeled; stable ordering for ties/intervals.
- [ ] Segment classification visible; no fabricated direct route across hidden stops.
- [ ] Antimeridian routes fit without world-spanning camera error.
- [ ] Play never starts automatically.
- [ ] Pause/resume preserves stage and reading time; speed changes remain consistent; dwell clamped to 8–20 s before speed division.
- [ ] Manual gesture/event/filter/detail/navigation/hidden-tab interrupts immediately.
- [ ] Rapid selections cannot commit stale route/camera/timer callbacks.
- [ ] Reduced motion disables flights/drawing/smooth scroll/counters.
- [ ] Back/forward restores event/filter and never restarts playback.
- [ ] Query changes do not remount map/masthead or invoke page transition.
- [ ] Rapid pathname navigation never shows wrong page under old key.
- [ ] All routes handle real initial/code/data/image/map loading and errors.
- [ ] Snapshot works during API cold start; invalid snapshot/version mismatch handled.
- [ ] Content-version mismatch shows reload notice without losing selection or focus.
- [ ] App load sends exactly one wake `GET /health`; failure is silent and does not block the journey.
- [ ] Quiz accepts correct MCQ and curated identification aliases.
- [ ] Duplicate/foreign question/option IDs and forged score rejected.
- [ ] Partial/final scoring denominator correct; unanswered policy visible.
- [ ] API error preserves quiz draft, retry cannot fabricate score.
- [ ] LocalStorage reload, corrupt data, schema mismatch, quota/blocked storage and reset tested.
- [ ] Every dilemma branch reachable and terminal state valid; hypothetical label remains visible.
- [ ] References search debounced/cancelable; empty results recoverable.
- [ ] Fullscreen unsupported, GPU missing, map style failure/context loss have fallback.
- [ ] Clean browser visits every module without credentials or deployment login.

### Playwright visitor journeys

1. Public arrival → map → event → visit chooser → timeline → cited full dispatch.
2. Filter period/region → play → pause → speed → manual interruption → clear filters.
3. Biography milestone → journey deep link → browser back → restored page position.
4. Work → lawful excerpt dialog → source → study guide → MCQ/identification → result → reload.
5. Dilemma branch → consequence/history/reflection → reload/restart.
6. References search/filter → source anchor → clear empty search.
7. Mobile menu → map → dispatch strip → keyboard/text alternative → reduced-motion preference.
8. API offline/cold start → snapshot browsing → evaluation unavailable → retry after service recovers.

Use fresh isolated browser contexts; never depend on existing user sessions.

### Responsive and visual review

Required widths: 375, 768, 1024, 1440px. Include representative portrait/landscape heights and 320px reflow. Test Chromium, Firefox and WebKit as supported by runtime/CI; manual Safari/iOS and touch map behavior where available.

Capture journey initial/selected/filtered/playing/paused/error states; biography; works/reader; quiz/results; dilemma/terminal; references/no-results; menu/dispatch strip/modal. Freeze animations, seed stable data, await fonts/map readiness for deterministic baselines.

Compare to approved HTML-derived design, not nonexistent PNGs. First browser mockups still require human review. Screenshot existence does not equal passed visual review.

### Accessibility acceptance

WCAG 2.2 AA target:

- Semantic landmarks, heading order, skip link, meaningful titles.
- Complete keyboard path and chronological alternative to map.
- Visible focus, proper modal focus containment and return.
- Controls labeled, preferred 44px touch size, meaningful disabled reasons.
- Screen reader event descriptions; discrete polite announcements, no animation-frame chatter.
- Sufficient rendered contrast and non-color cues.
- 200% zoom and 400%/320px reflow; no masthead/fixed UI obscuring focused element.
- Reduced motion in CSS, Motion and map controller.
- Error association and recovery; instructions do not rely only on position/color.

Automated scans supplement, not replace, manual keyboard/screen-reader review.

### Performance budgets and measurement

Provisional engineering targets, not achieved measurements:

- Core Web Vitals: LCP ≤2.5s, INP ≤200ms, CLS ≤0.1 at 75th percentile when field data available.
- Initial shell JS target ≤200KB gzip excluding separately loaded MapLibre; inspect actual output before final budget.
- Separate MapLibre chunk; load immediately on journey, do not idle-delay primary map.
- Essential journey content target ≤150KB gzip; full narratives/media separate.
- Initial basemap geometry target ≤500KB compressed; measure quality/Philippines visibility before acceptance.
- Locally hosted fonts minimal families/weights; preload only critical face.
- Responsive AVIF/WebP derivatives where lawful, lazy nonessential images, explicit dimensions.
- Route-level lazy modules, cached public GET data, bounded lists, stable map instance.
- No React updates per frame; measure route paint/source worker overhead.
- Warm API latency target under 500ms for bootstrap in representative region; cold start reported separately.

Lighthouse lab runs, browser performance traces, network transfer and SQL query plans recorded with device/network/test conditions. Do not report field CWV from lab scores. Investigate measurable regressions rather than claim arbitrary perfect scores.

### Planned quality commands

Scripts to define during implementation:

```text
npm run lint
npm run typecheck
npm run test
npm run test:api
npm run test:db
npm run test:e2e
npm run build
npm run content:validate
npm run snapshot:validate
```

No command above has been executed; scripts do not yet exist. Progress evidence must include actual command/date/result and failure details.

## 12. Deployment and free-demo operation

### Chosen approach

User selected free demo first. No paid service. Early skeleton deployment and `git init` authorized for Phase 2 (2026-12-03); user supplies or creates the hosting accounts.

- Vercel: frontend and versioned static assets.
- Render Free: Express API.
- Neon Free: PostgreSQL.
- Self-hosted public-domain atlas geometry: no map-service bill/key.
- No user authentication even if hosting platform offers it; production URL must not require platform login.

### Verified free-tier constraints

Official pages checked 2026-12-03; limits can change and must be rechecked before deployment.

| Provider | Observed constraints | Plan response |
| --- | --- | --- |
| Render Free web service | Sleeps after 15 minutes idle; wake about one minute; 750 workspace instance-hours/month; ephemeral filesystem; provider says free instances not for production | Snapshot-first reading, honest API status; no artificial keepalive; content/database not stored in local runtime filesystem |
| Render Free Postgres | Expires after 30 days | Do not use; choose Neon as requested |
| Neon Free | Pricing page: 100 CU-hours/project, 1GB/project storage, 5GB/project egress, 5-minute scale-to-zero, 6-hour/1GB restore history | Small content dataset, pooled connection, usage watch, independent reviewed content/backup export |
| Vercel Hobby | Documentation shows 100GB fast data transfer, 1M CDN requests/month and other quotas; terms restrict use to personal or non-commercial | Confirm ownership/use qualifies; optimize assets and monitor quotas; no commercial eligibility assumption |

Neon pricing page inspected was updated 2026-11-04. Do not copy older storage/quota numbers from memory. Provider free quotas have no application uptime guarantee and may suspend service on limits.

Vercel terms currently describe model-training use of Hobby/trial content with opt-out controls. Deployment owner should review applicable terms/settings and content permissions before uploading third-party material.

### Snapshot strategy

One reviewed content release generates:

1. Database seed inputs.
2. Same-origin public bootstrap snapshot.
3. Lazy per-module public snapshots.
4. Source/media attribution manifest.

Snapshots carry schema/content version and generated/review dates. Do not include secrets, scoring keys, unreviewed claims or unlicensed full texts.

The journey reads the same-origin snapshot and never waits on the API. On app load the frontend sends one fire-and-forget `GET /health` so Render wakes while the visitor explores the map; this is a per-visit request, not a cron keepalive. Module pages (biography, works, study, dilemmas, references) fetch from the API, which keeps the DOCX requirement that modules connect to the backend, and fall back to their lazy snapshots with an honest status when the API is cold or down. Show retry rather than fake success.

Quiz questions/draft progress can be available from public snapshot. Authoritative evaluation still requires API; show pending/unavailable state and preserve answers during cold start. Full functionality acceptance requires successful live API evaluation, not merely snapshot browsing.

Seeds and snapshot ship from the same release, so content rarely changes mid-session. API responses carry `contentVersion`; on mismatch with the loaded snapshot, pause playback and show a nonblocking “New edition available — reload” notice. No in-place record reconciliation, and never mix old event IDs with new source/route data.

No external cron/automation to defeat Render sleeping. A free demo is not “always-on production.”

### Environment and headers

Frontend public configuration: API base URL, content version, any nonsecret feature flags. Never expose database URL under Vite-prefixed variables.

Backend server-only configuration: `DATABASE_URL`, `PORT`, `NODE_ENV`, allowed frontend origins, pool/request timeout/rate settings and content release. Validate at startup. Environment examples contain placeholders only.

Vercel SPA rewrites must preserve actual static assets and handle deep links. API routing must not accidentally return `index.html` for API calls. Frontend/back-end caching and CSP tested on deployed URLs.

Evaluate in Phase 2: a Vercel rewrite from `/api/*` to Render would make the API same-origin (no CORS, simpler `connect-src`). Adopt it only if Vercel's external-rewrite timeout tolerates Render's ~1-minute wake; otherwise keep the cross-origin API with explicit CORS.

Same-origin bundled map worker allows restrictive `worker-src 'self'`; inspect exact pinned MapLibre requirements. Permit only required image/font/connect sources; no broad CSP relaxation to hide integration bugs.

Render binds `0.0.0.0` and provider `PORT`, starts compiled server, handles graceful shutdown. Set Node 26 through `.node-version` (or `NODE_VERSION=26`); Render's default is 24. Keep frontend/API/Neon regions sensible to reduce latency. Use Neon pooled TLS URL for API and appropriate direct/migration URL for migration tooling.

### Deployment sequence

Phase 2 skeleton (authorized 2026-12-03):

1. `git init`; create the remote with user-provided account access.
2. Provision free Neon, Render and Vercel projects; configure secrets.
3. Run migrations on the empty database; deploy API `/health` and the frontend shell.
4. Verify public access without login, SPA deep links, map worker under CSP, CORS, Node 26 patch on both hosts, Render cold start.

Release (Phase 7):

5. Run content/rights checks, full automated suite and production build.
6. Run reviewed migrations and idempotent seed; generate/validate matching snapshot.
7. Deploy API; test liveness/readiness, CORS, errors and evaluation.
8. Deploy frontend; verify assets/fonts, cold start, snapshot, browser history, reduced motion, all route/module journeys.
9. Record URLs, release IDs, commands, known limitations and backup recovery.

No purchase, domain registration or paid upgrade without explicit approval.

### CI and rollback

Proposed CI: clean locked install → lint/typecheck → unit/UI/API/DB tests → content validation → build → deterministic browser smoke. Full cross-browser/visual/performance review before release. Fork/untrusted CI must not receive production secrets.

Preview deployments use separate test data and allowed origins. No visitor-gating accidentally enabled on public release.

Rollback frontend/API to compatible release; keep snapshot schema/content version matched. Database migrations planned backward-compatible where possible. Back up before destructive migration; no blind down migration or broad reset.

Content seeds reconstruct reviewed dataset but are not substitute for independent database backups. Document export/restore and rehearse on nonproduction database. Free Neon restore window is short; never claim robust backup coverage without a tested procedure.

### Production upgrade gate

Before dependable institutional launch: review traffic/availability requirements, always-on API options, quotas, ownership, backups, monitoring and costs. Paid always-on infrastructure may be justified, but is not authorized by free-demo decision. Present actual measured needs and budget first.

## 13. Progress, unresolved issues and approval

### Implementation status (2026-12-03)

User instruction: "no hosting yet. just produce the project front-end back-end." Phases 2–6 were built locally; Phase 2 skeleton deployment and all of Phase 7 deployment are deferred. Git repository initialized; nothing committed.

Executed evidence (all run 2026-12-03 on Node 26.7.0, PostgreSQL 18 local cluster):

| Check | Result |
| --- | --- |
| `npm run lint`, `npm run typecheck` | Pass (all workspaces + e2e) |
| `npm test` | 9 contracts + 21 web unit/UI tests pass |
| `npm run test:api` | 45 pass (incl. reviewed-release and chapter-summary checks): content-loader unit, Supertest API, real-PostgreSQL migration/seed/constraint tests |
| `npx playwright test` | 54 pass (one mobile-only test skipped on desktop), real MapLibre via SwiftShader, axe WCAG 2.2 AA scan with zero serious/critical findings on all routes |
| `npm run content:validate` | 40 events, 21 locations, 29 visits, 27 segments, 5 works, 4 guides, 2 quizzes, 2 dilemmas, 14 sources |
| `npm run snapshot:validate` | 55 files schema-valid, no answer-key fields, version matches release |
| `npm run build` | Pass. Gzip: main JS 207 KB (target 200 KB — 7 KB over), MapLibre chunk 306 KB, Motion features 17 KB async, journey bootstrap JSON 12 KB, atlas geometry 415 KB |
| Manual screenshots | 375, 768, 1024, 1440 px reviewed for journey; module pages at 375/1024/1440; no horizontal overflow (also asserted in e2e) |

Deviations from this plan, each deliberate:

1. **TypeScript 6.0.3, not 7.0.2.** typescript-eslint 8.74 peers require TypeScript <6.1 (the risk flagged in Section 2).
2. **Map labels and cluster counts are accessible DOM markers (buttons), not symbol layers.** This removes the glyph-PBF pipeline entirely and gives every place keyboard access. Clusters aggregate a `selected` flag so a selected place inside a cluster stays visible.
3. **Local database is a Homebrew PostgreSQL 18 cluster** (`scripts/pg-local.mjs`) because Docker was not running; `docker-compose.yml` and CI use `postgres:18` with the same roles.
4. **The snapshot is generated from the seeded database through the API's own service layer**, and an API test asserts the live journey response equals the committed snapshot.
5. **Natural Earth geometry is committed** under `apps/web/public/maps` (built by `npm run map:build`), not downloaded at build time.

Known gaps (not claimed as done):

Editorial review (2026-12-03, by Claude at the user's request "finish all editorial review"):

- Every quoted excerpt (50) was matched verbatim against the cached Gutenberg/Wikisource text; every unquoted citation (76) was read at its line range against the claim; the NHCP marker and catalogue records were re-read online.
- Unsupported wording was rewritten or removed: 12 event "significance" lines, 4 work "significance" passages and one quiz explanation ("now Rizal Park" → Craig's "now called the Luneta"); new citations were added for every replacement.
- 39 events are `reviewed`; `arrest-at-sea-1896` stays `disputed` (Port Said vs Suez) with both accounts shown. `content/release.yaml` records who reviewed and how.
- All 64 Noli and 39 Fili chapter summaries were written from Derbyshire's chapter text (read in condensed form, with specific facts checked in the full text) and carry chapter/line locators shown on the work pages.

- Content: no team reflections; no historical images (media tables exist, empty); coordinates are approximate city centres awaiting independent verification.
- Main JS bundle 7 KB over the provisional 200 KB gzip target (React DOM, React Router, Zod and Motion dominate; moving client validation to `zod/mini` is the likely fix).
- Not performed: Lighthouse/Core Web Vitals measurement, real-device touch testing, manual screen-reader pass, Firefox/WebKit runs, SQL `EXPLAIN ANALYZE` at volume, dependency licence audit, hosting, backup/restore rehearsal.
- `docs/ARCHITECTURE.md` and `docs/DESIGN_SYSTEM.md` remain pre-review notes; this file wins on conflicts.

### Completed planning work

- [x] Repository/reference audit.
- [x] Entire DOCX text read.
- [x] HTML structure/CSS analyzed.
- [x] Functional conflicts reconciled.
- [x] User confirmed HTML baseline and free-demo priority.
- [x] Official Motion docs/example source inspected.
- [x] MapLibre v6 requirements and native line examples inspected.
- [x] Natural Earth licensing and OSM tile policy reviewed.
- [x] Current package registry metadata checked.
- [x] Hosting official limits/terms reviewed.
- [x] Solid-color contrast calculated.
- [x] Desktop/mobile text wireframes and component system proposed.
- [x] Full self-contained root plan saved.
- [x] Plan review incorporated; Node 26 support confirmed on Vercel (default) and Render (explicit version).

### Not completed

- [ ] Planning approval.
- [ ] Rendered desktop/mobile mockups or screenshots.
- [ ] Complete verified historical itinerary/coordinates/route dataset.
- [ ] Claim-level source review for all narratives.
- [ ] Rights clearance for fonts, historical images and three poem editions.
- [ ] Actual authored/approved team reflections.
- [ ] Any application code, dependency install, migrations or seeds.
- [ ] Any automated application test, build, browser run or performance audit.
- [ ] Hosting setup or deployment.

### Executed audit checks

| Check | Result |
| --- | --- |
| Directory inspection | Reference-only project at audit |
| DOCX ZIP/XML extraction in memory | Full document text printed; no archive files written |
| HTML source inspection | 386,139 characters; editorial CSS/structure extracted; static SVG paths not treated as historical data |
| Runtime inspection | Node v26.7.0; npm 11.19.0; Git binary 2.50.1 |
| Contrast calculation | Ratios recorded in Section 6; small sepia text fails 4.5:1 |
| Registry HTTP metadata | Candidate versions/peers/engines recorded; no install/build validation |
| Official documentation HTTP reads | Findings/source links recorded |
| NHCP primary catalog reads | Catalog records inspected; complete underlying volumes not read |
| Main NHCP article request | 403; not used as verified evidence |
| Application tests | Not run; application/test scripts do not exist |

### Open issues

1. Missing PNGs: accepted HTML baseline; revisit only if user supplies images.
2. Historical source completeness: full research and content review required.
3. Rights: verify exact editions, translators, images and font files.
4. Rendered design: text wireframes are not rendered mockups.
5. Compatibility: registry peers suggest candidate alignment; runtime integration unproven. TypeScript 7 tooling support is the likeliest break.
6. WebGL2: older school devices may need chronological alternative.
7. Free backend: cold start delays grading; snapshot mitigates reading/map availability only.
8. Deployment ownership/eligibility: confirm Vercel plan terms and owner permissions.
9. Team reflections: require supplied/approved content and attribution.
10. Content volume: two novels' chapter guides (Noli 64 chapters, Fili 39), quizzes and dilemmas are researched by Claude via web search and need user review time per release.
11. Hosting accounts: user must create or grant access to Vercel, Render and Neon before the Phase 2 skeleton deployment.

No additional blocking questions for planning. Defaults are English interface, original-language works with requested lawful translations, general student/college-level explanations, no nickname, no personal-data collection and no paid service.

### Approval requested

Approve:

- [ ] Map-first editorial layout and inline mobile dispatch strip.
- [ ] Web-search content research with user review per release.
- [ ] Proposed stack/workspace and version-validation gate.
- [ ] Historical evidence/precision/rights publication rules.
- [ ] Database/API/selection/playback contracts.
- [ ] Snapshot-backed free-demo limitations.
- [ ] Incremental phases and actual-test evidence gates.

Approval authorizes next implementation phase only when user explicitly requests it. Current instruction remains: do not implement.

## 14. Research links

Official technical sources inspected or used through Context7 retrieval:

- https://motion.dev/docs/react
- https://motion.dev/docs/react-animation
- https://motion.dev/docs/react-animate-presence
- https://motion.dev/docs/react-layout-animations
- https://motion.dev/docs/react-svg-animation
- https://motion.dev/docs/react-use-scroll
- https://motion.dev/docs/react-use-reduced-motion
- https://motion.dev/docs/react-lazy-motion
- https://motion.dev/docs/react-reduce-bundle-size
- https://motion.dev/docs/react-use-animate
- https://motion.dev/examples/react-shared-layout-animation
- https://maplibre.org/maplibre-gl-js/docs/examples/animate-a-line/
- https://maplibre.org/maplibre-gl-js/docs/guides/v5-to-v6-migration-guide/
- https://github.com/maplibre/maplibre-gl-js/blob/main/test/examples/create-a-gradient-line-using-an-expression.html
- https://github.com/maplibre/maplibre-gl-js/blob/main/test/examples/create-and-style-clusters.html
- https://reactrouter.com/api/declarative-routers/BrowserRouter
- https://reactrouter.com/api/hooks/useNavigationType
- https://reactrouter.com/api/components/ScrollRestoration
- https://www.naturalearthdata.com/about/terms-of-use/
- https://operations.osmfoundation.org/policies/tiles/
- https://render.com/docs/free
- https://render.com/docs/node-version
- https://vercel.com/changelog/node-js-26-lts-is-now-generally-available-on-vercel
- https://nodejs.org/en/blog/release/v26.0.0
- https://neon.com/pricing
- https://vercel.com/docs/plans/hobby
- https://vercel.com/docs/limits/fair-use-guidelines
- https://vercel.com/legal/terms

Registry pattern: `https://registry.npmjs.org/<URL-encoded-package-name>/latest`.

Historical catalog links and their specific verification limits appear in Section 10. Search-result snippets were discovery aids, not authoritative seed content.
