"""Supabase client with the secret key: Auth admin API (and Storage later). Never used for database access."""

from functools import cache

from supabase import Client, create_client

from vca.settings import settings


@cache
def admin() -> Client:
    return create_client(settings.supabase_url, settings.supabase_service_role_key)
