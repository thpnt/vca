import { supabase } from './supabase'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

/** Calls the FastAPI backend with the Supabase access token; throws the API's `detail` message on error. */
export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const { data } = await supabase.auth.getSession()
  const res = await fetch(`${API_URL}${path}`, {
    method: init.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(data.session && { Authorization: `Bearer ${data.session.access_token}` }),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  })
  const json = res.status === 204 ? null : await res.json()
  if (!res.ok) {
    const detail = json?.detail
    throw new Error(typeof detail === 'string' ? detail : 'Une erreur est survenue')
  }
  return json as T
}
