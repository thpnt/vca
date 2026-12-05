import { createFileRoute, redirect } from '@tanstack/react-router'
import { homeFor, meQuery } from '@/hooks/accounts'
import { supabase } from '@/lib/supabase'

export const Route = createFileRoute('/')({
  beforeLoad: async ({ context }) => {
    const { data } = await supabase.auth.getSession()
    if (!data.session) throw redirect({ to: '/login' })
    throw redirect({ to: homeFor(await context.queryClient.ensureQueryData(meQuery)) })
  },
})
