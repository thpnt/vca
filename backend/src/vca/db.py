"""Postgres access: plain SQL with psycopg 3 through the Supabase pooler (session mode)."""

from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from vca.settings import settings

# Opened lazily on first use; `with pool.connection() as conn` commits on success, rolls back on error.
pool = ConnectionPool(settings.database_url, min_size=1, max_size=5, kwargs={"row_factory": dict_row}, open=False)


def connection():
    if pool.closed:
        pool.open()
    return pool.connection()
