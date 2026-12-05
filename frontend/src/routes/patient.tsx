import { createFileRoute, Link } from '@tanstack/react-router'
import { AppHeader } from '@/components/app-header'
import { useMe } from '@/hooks/accounts'
import { usePatientMemories } from '@/hooks/memories'
import { requireSpace } from '@/lib/guards'

export const Route = createFileRoute('/patient')({
  beforeLoad: ({ context }) => requireSpace(context.queryClient, '/patient'),
  component: PatientSpace,
})

function PatientSpace() {
  const { data: me } = useMe()
  const patientId = me?.patients.find((p) => p.role === 'patient')?.id
  return (
    <>
      <AppHeader />
      <section className="mx-auto max-w-4xl px-6 py-12">
        <h1 className="text-4xl font-medium">Bonjour {me?.profile.display_name}</h1>
        {patientId && <Library patientId={patientId} />}
      </section>
    </>
  )
}

function Library({ patientId }: { patientId: string }) {
  const { data: memories } = usePatientMemories(patientId)
  if (!memories) return null
  if (memories.length === 0)
    return <p className="mt-4 text-xl text-muted-foreground">Vos souvenirs apparaîtront ici.</p>
  return (
    <>
      <p className="mt-4 text-xl text-muted-foreground">Choisissez un souvenir à regarder.</p>
      <ul className="mt-8 grid gap-6 sm:grid-cols-2">
        {memories.map((m) => (
          <li key={m.id}>
            <Link
              to="/patient/memories/$memoryId"
              params={{ memoryId: m.id }}
              className="block overflow-hidden rounded-xl border bg-card transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <img src={m.cover_url} alt="" className="aspect-[4/3] w-full object-cover" />
              <span className="block p-5 text-2xl font-medium">{m.title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
