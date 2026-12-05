"""Generation worker: the queue is `generation_jobs`. One process, one job at a time.

Run with `uv run vca-worker`. Tests call `run_until_empty()`.

shortcut: no lease renewal, retries or crash recovery yet (`locked_until` is unused); #5 adds them.
"""

import asyncio
import logging
import time

from vca import db
from vca.generation.orchestrator import generate

log = logging.getLogger("vca.worker")


def claim_job(memory_id: str | None = None) -> dict | None:
    """Takes the oldest queued job (of `memory_id` if given), or None. SKIP LOCKED keeps two workers apart."""
    with db.connection() as conn:
        return conn.execute(
            """update generation_jobs set status = 'running', started_at = now()
               where id = (select id from generation_jobs
                           where status = 'queued' and (%(m)s::uuid is null or memory_id = %(m)s::uuid)
                           order by created_at for update skip locked limit 1)
               returning id, memory_id""",
            {"m": memory_id},
        ).fetchone()


def run_job(job: dict) -> None:
    error = None
    try:
        ok = asyncio.run(generate(job["memory_id"]))
        if not ok:
            error = "Une ou plusieurs étapes ont échoué"
    except Exception as e:
        log.exception("job %s crashed", job["id"])
        ok, error = False, str(e) or type(e).__name__
    with db.connection() as conn:
        conn.execute(
            "update generation_jobs set status = %s, error = %s, finished_at = now() where id = %s",
            ("succeeded" if ok else "failed", error, job["id"]),
        )
        conn.execute("update memories set status = %s where id = %s", ("ready" if ok else "failed", job["memory_id"]))


def run_until_empty(memory_id: str) -> None:
    """Test hook, scoped to one memory so parallel test runs on the shared database don't steal jobs."""
    while job := claim_job(memory_id):
        run_job(job)


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(message)s")
    log.info("worker started")
    while True:
        if job := claim_job():
            log.info("job %s: memory %s", job["id"], job["memory_id"])
            run_job(job)
        else:
            time.sleep(2)
