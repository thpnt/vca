# vca

Réminiscence: see `GLOSSARY.md` and the spec (issue #1).

- `backend/`: Python project (uv, ruff). FastAPI API in `vca.api`, worker to come in the same package.
- `frontend/`: Vite SPA (pnpm, TanStack Router and Query, Tailwind, shadcn/ui).
- `supabase/migrations/`: the only way the schema changes.

Copy `.env.example` to `.env` at the repo root and fill it in.

```sh
cd backend && uv run uvicorn vca.api.main:app --reload   # API on :8000
cd backend && uv run pytest                              # tests (real Supabase, data cleaned up)
cd backend && uv run ruff check . && uv run ruff format .
cd frontend && pnpm install && pnpm dev                  # SPA on :5173
cd backend && uv run vca-seed [MEDIA_DIR]                # demo data (re-runnable, replaces the previous demo)
```

The demo seed creates fictional data only: a family account and a patient account (credentials printed at the end), a
voice profile, 3 published memories and about 4 weeks of exercise sessions. Media come from the mock fixtures, or from
`MEDIA_DIR` (results of a live generation): one folder per memory, `1/`, `2/`, `3/`, each with `photo.jpg`, `film.mp4`
and `exercise.json`.
