# Deployment: Vercel + Render + Neon (free tiers)

Order matters: database → API → web → CORS.

## 1. Neon (PostgreSQL)
1. Create a project at console.neon.tech (region near Singapore). Database `rizal`.
2. Create `rizal_api` **with SQL as the owner** (`create role rizal_api login password '…'`). Roles made in the Neon console or CLI join `neon_superuser` and can write. The owner role Neon creates is the migrator.
3. Copy two connection strings (`sslmode=require`; use the direct, non-pooler host for the API): owner → `DATABASE_URL`, `rizal_api` → `API_DATABASE_URL`.
4. From this machine, migrate and seed (create `rizal_api` *before* migrating — the migration grants it SELECT):
   ```sh
   DATABASE_URL='<owner url>' npm run db:migrate
   DATABASE_URL='<owner url>' npm run db:seed
   ```
   Never put these URLs in git.

## 2. Render (API)
1. dashboard.render.com → New → Blueprint → pick the GitHub repo; `render.yaml` defines `rizal-api`.
2. Set secrets: `API_DATABASE_URL` = rizal_api URL; `ALLOWED_ORIGINS` = the Vercel URL (set a placeholder first, fix in step 4).
3. Check `https://<service>.onrender.com/health` returns ok. Free instances sleep after 15 min idle; first request takes ~1 min.

## 3. Vercel (web)
```sh
vercel link --yes --project rizal-reimagined   # from the repo root
vercel project update rizal-reimagined --root-directory apps/web --framework vite --node-version 26.x
vercel env add VITE_API_BASE_URL production   # https://<service>.onrender.com
vercel --prod
```

## 4. Close the loop
Set Render `ALLOWED_ORIGINS` to the final `https://<project>.vercel.app` and redeploy. Then smoke test: deep link `/works/noli-me-tangere` reloads, the map renders, a quiz answer is checked (needs the live API).
