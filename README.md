# Rizal Reimagined

A public, no-login educational site on the life, writings and legacy of José Rizal (1861–1896): an interactive historical atlas with guided playback, biography, literary works (including *Mi último adiós* in Spanish, English and Tagalog), study portal with server-scored quizzes, decision dilemmas, and a references index.

**Content status:** reviewed edition `2026-12-03-reviewed-1`. Every record cites a fetched source (public-domain texts and NHCP records), and each claim was checked against its cited lines. The review was done by Claude at the project owner's request; see `content/release.yaml`. One event is marked disputed and shows both accounts. Every chapter of both novels has a summary written from Derbyshire's translation.

The authoritative plan, decisions and acceptance gates are in [`PLAN.md`](PLAN.md).

## Stack

- **Web** (`apps/web`): React 19, TypeScript, Vite 8, Tailwind CSS 4, React Router 8 (data mode), TanStack Query 5, Motion, MapLibre GL JS 6, Lucide.
- **API** (`apps/api`): Node 26, Express 5, PostgreSQL via `pg` (parameterized SQL, no ORM), Zod, Helmet, CORS, rate limiting, pino.
- **Contracts** (`packages/contracts`): shared Zod schemas, historical-date model, answer normalization, dilemma graph checks.
- **Content** (`content/`): YAML records validated at build time; seeds the database and generates the public snapshot.
- **Tests**: Vitest, React Testing Library, Supertest against real PostgreSQL, Playwright with real MapLibre/WebGL rendering, axe.

## Prerequisites

- Node.js 26 (see `.node-version`) and npm 11.
- PostgreSQL 17 or 18 binaries (Homebrew `postgresql@18` is detected automatically), **or** Docker (`docker compose up -d` uses `docker-compose.yml`).

## Run locally

```bash
npm ci
npm run db:start      # disposable local cluster on 127.0.0.1:54329, creates roles, databases and .env
npm run db:migrate
npm run db:seed
npm run dev:api       # http://localhost:8787  (read-only database role)
npm run dev:web       # http://localhost:5173
```

The journey map reads the committed snapshot (`apps/web/public/content/v1`), so it works even when the API is off. Module pages call the API and fall back to the snapshot, saying so on the page. Quiz scoring always needs the API.

`npm run db:stop` stops the local cluster. `npm run db:reset` drops, migrates and reseeds the **local** database (it refuses non-local hosts).

## Scripts

| Command | What it does |
| --- | --- |
| `npm run lint` / `npm run typecheck` | ESLint; TypeScript for every workspace and the e2e tests |
| `npm test` | Contracts and web unit/UI tests |
| `npm run test:api` | Content-loader unit tests plus API and database integration tests on a fresh test schema |
| `npm run test:e2e` | Playwright journeys (builds the web app, starts preview + API) |
| `npm run content:validate` | Schema, references, citations, dates, quiz keys, dilemma reachability |
| `npm run snapshot:build` / `snapshot:validate` | Regenerate / verify the public snapshot from the seeded database |
| `npm run build` | Contracts, API and web production builds |
| `npm run map:build -- <dir>` | Rebuild atlas geometry from downloaded Natural Earth GeoJSON |

## Content workflow

1. Edit YAML in `content/` (events, locations, visits, segments, works, study guides, quizzes, dilemmas, sources). Every claim needs a citation to a source in `content/sources.yaml` with a locator.
2. `npm run content:validate`
3. `npm run db:seed` (idempotent; refuses to delete records missing from the release unless run with `--withdraw`).
4. `npm run snapshot:build && npm run snapshot:validate`, then commit the content and snapshot together.
5. After editorial review, mark records `reviewed` and set `status: reviewed` in `content/release.yaml`. The validator blocks a reviewed release that still contains unreviewed records.

Research rules (PLAN.md Section 10): search results are discovery only; claims are cited only after reading the source text. Team reflections must be written and approved by named team members.

## Layout

```text
apps/api        Express API, content loader/validator, seed, snapshot builder, tests
apps/web        React app (features/journey, biography, works, study, dilemmas, references)
packages/contracts  Shared schemas and domain helpers
content/        Reviewed-content source of truth (YAML + poem texts)
db/migrations   SQL migrations (node-pg-migrate)
scripts/        Local PostgreSQL helper, Natural Earth basemap builder
tests/e2e       Playwright suites
```

## Credits

Map geometry: Made with Natural Earth (public domain). Rendering: MapLibre GL JS (BSD-3). Fonts: Playfair Display, Source Serif 4, Inter (SIL OFL 1.1, self-hosted via Fontsource). Historical texts: Project Gutenberg editions of Craig (1913) and Derbyshire's translations (1912–13), Wikisource transcriptions, NHCP catalogue records. Full list at `/references`.
# Rizal-Reimagined
