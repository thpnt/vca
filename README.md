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
```
