import { useNavigate } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { useSwitchAccount } from '@/hooks/accounts'

export function AppHeader({ children }: { children?: ReactNode }) {
  const switchAccount = useSwitchAccount()
  const navigate = useNavigate()
  return (
    <header className="flex items-center gap-4 border-b bg-background px-6 py-3">
      <span className="font-medium">Réminiscence</span>
      <div className="flex flex-1 items-center gap-3">{children}</div>
      <Button variant="ghost" onClick={() => switchAccount('/patient').then(() => navigate({ to: '/patient' }))}>
        Passer au compte patient
      </Button>
    </header>
  )
}
