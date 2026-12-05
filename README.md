# vca

Réminiscence: see `GLOSSARY.md` and the spec (issue #1).

- `backend/`: Python project (uv, ruff). FastAPI API in `vca.api`, generation worker in `vca.worker`.
- `frontend/`: Vite SPA (pnpm, TanStack Router and Query, Tailwind, shadcn/ui).
- `supabase/migrations/`: the only way the schema changes.

Copy `.env.example` to `.env` at the repo root and fill it in.

```sh
make install    # backend and frontend dependencies
make dev        # API :8000, worker and UI :5173 (providers as set in .env, mock by default); Ctrl-C stops all
make dev-test   # same, with Claude and ElevenLabs live and Higgsfield off (photos used as-is): paid calls
make stop       # stops any local API, worker or UI
make test       # backend tests
make lint
```

Or run each process yourself:

```sh
cd backend && uv run uvicorn vca.api.main:app --reload   # API on :8000
cd backend && uv run pytest                              # tests (real Supabase, data cleaned up)
cd backend && uv run ruff check . && uv run ruff format .
cd frontend && pnpm install && pnpm dev                  # SPA on :5173
cd backend && uv run vca-worker                          # generation worker (polls the job queue)
cd backend && uv run vca-seed [MEDIA_DIR]                # demo data (re-runnable, replaces the previous demo)
```

The demo seed creates fictional data only: a family account and a patient account (credentials printed at the end), a
voice profile, 3 published memories and about 4 weeks of exercise sessions. Each memory has a fictional family photo, description, narrated film and matching exercise. Media come from the bundled demo, or from
`MEDIA_DIR` (results of a live generation): one folder per memory, `1/`, `2/`, `3/`, each with `photo.jpg`, `film.mp4`
and `exercise.json`.

## Deploy

Secrets live only in the Railway service variables (and your local `.env`). Vercel gets only the public `VITE_*` values.

### Database (Supabase)

Migrations in `supabase/migrations/` are applied with the Supabase CLI:

```sh
npx supabase login
npx supabase link --project-ref <project-ref>   # asks for the database password
npx supabase db push --dry-run                  # list pending migrations
npx supabase db push
```

### Backend: API and worker (Railway)

One Railway project, two services from this repo, both with **Root Directory** `backend`. They build with Railpack using `backend/railpack.json`: uv install (editable, so `config/` is found next to `src/`) and FFmpeg in the final image.

1. **api**: default start command (uvicorn on `$PORT`). Generate a public domain in Networking.
2. **worker**: Settings > Deploy > Custom Start Command `vca-worker`. No public domain.
3. Variables for both services: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL` (pooler, session mode), `CLAUDE_MODE`, `HIGGSFIELD_MODE`, `ELEVENLABS_MODE` and the provider keys. On **api** also `CORS_ORIGINS=["https://<your-app>.vercel.app"]`. Never set `PLAYGROUND_ENABLED` in production.

### Frontend (Vercel)

Import the repo with **Root Directory** `frontend` (Vite preset, `pnpm build`, output `dist`). `frontend/vercel.json` rewrites every path to `index.html` for client-side routing. Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_KEY` (publishable key) and `VITE_API_URL` (the Railway api domain, `https://…`). Then add the Vercel domain to `CORS_ORIGINS` on the api service.
