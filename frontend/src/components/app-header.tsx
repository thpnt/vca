import { useNavigate } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { useSignOut } from '@/hooks/accounts'

export function AppHeader({ children }: { children?: ReactNode }) {
  const signOut = useSignOut()
  const navigate = useNavigate()
  return (
    <header className="flex items-center gap-4 border-b bg-background px-6 py-3">
      <span className="font-medium">Réminiscence</span>
      <div className="flex flex-1 items-center gap-3">{children}</div>
      <Button variant="ghost" onClick={() => signOut().then(() => navigate({ to: '/login' }))}>
        Se déconnecter
      </Button>
    </header>
  )
}
