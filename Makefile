# Local dev. `make dev` runs in mock mode (no paid calls); `make dev-test` runs Claude and ElevenLabs live,
# with Higgsfield off (photos used as-is). Ctrl-C stops all three processes.
.PHONY: install dev dev-test stop test lint

RUN = trap "kill 0" INT TERM; \
	(cd backend && uv run uvicorn vca.api.main:app --port 8000 --reload) & \
	(cd backend && uv run vca-worker) & \
	(cd frontend && pnpm exec vite --port 5173 --strictPort) & \
	wait

install:
	cd backend && uv sync
	cd frontend && pnpm install

dev: stop
	@$(RUN)

dev-test: stop
	@export CLAUDE_MODE=live ELEVENLABS_MODE=live HIGGSFIELD_MODE=off; $(RUN)

# Stops any local API, UI or worker, whichever checkout started it.
stop:
	-@lsof -ti tcp:8000,5173 -sTCP:LISTEN | xargs kill 2>/dev/null; pkill -f vca-worker; true

test:
	cd backend && uv run pytest

lint:
	cd backend && uv run ruff check . && uv run ruff format --check .
	cd frontend && pnpm lint
