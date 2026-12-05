import { createFileRoute } from '@tanstack/react-router'
import { AppHeader } from '@/components/app-header'
import { useMe } from '@/hooks/accounts'
import { requireSpace } from '@/lib/guards'

export const Route = createFileRoute('/patient')({
  beforeLoad: ({ context }) => requireSpace(context.queryClient, '/patient'),
  component: PatientSpace,
})

function PatientSpace() {
  const { data: me } = useMe()
  return (
    <>
      <AppHeader />
      <section className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="text-4xl font-medium">Bonjour {me?.profile.display_name}</h1>
        <p className="mt-4 text-xl text-muted-foreground">Vos souvenirs apparaîtront ici.</p>
      </section>
    </>
  )
}
