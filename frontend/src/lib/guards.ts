import type { QueryClient } from '@tanstack/react-query'
import { redirect } from '@tanstack/react-router'
import { homeFor, meQuery } from '@/hooks/accounts'
import { supabase } from './supabase'

/** Route guard: signed-in users only, and only in the space that matches their account. */
export async function requireSpace(queryClient: QueryClient, space: '/family' | '/patient') {
  const { data } = await supabase.auth.getSession()
  if (!data.session) throw redirect({ to: '/login' })
  const home = homeFor(await queryClient.ensureQueryData(meQuery))
  if (home !== space) throw redirect({ to: home })
}
