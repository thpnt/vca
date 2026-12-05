import { createFileRoute, Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { display, FamilyShell, focusRing, glass, NoPatientYet, PageHeader, primaryButton } from '@/components/hippocampe'
import { MEMORY_STATUS_LABELS, usePatientMemories } from '@/hooks/memories'
import { requireSpace } from '@/lib/guards'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/family_/memories/')({
  beforeLoad: ({ context }) => requireSpace(context.queryClient, '/family'),
  component: MemoriesPage,
})

function MemoriesPage() {
  return (
    <FamilyShell active="/family/memories">
      {(patient) => (patient ? <Library key={patient.id} patientId={patient.id} name={patient.display_name} /> : <NoPatientYet />)}
    </FamilyShell>
  )
}

function Library({ patientId, name }: { patientId: string; name: string }) {
  const { data: memories } = usePatientMemories(patientId)
  return (
    <>
      <PageHeader
        above={memories ? `${memories.length} souvenir${memories.length === 1 ? '' : 's'} pour ${name}` : `Pour ${name}`}
        title="Souvenirs"
        action={
          <Link to="/family/memories/new" className={primaryButton}>
            <Plus className="size-5" aria-hidden /> Créer un souvenir
          </Link>
        }
      />
      {memories?.length === 0 && (
        <p className={cn(glass, 'p-hc-panel text-hc-lead text-hc-muted')}>Aucun souvenir pour le moment.</p>
      )}
      <ul className="grid gap-hc-desktop-gap sm:grid-cols-2 xl:grid-cols-3">
        {memories?.map((m) => (
          <li key={m.id}>
            <Link
              to={m.status === 'ready' || m.status === 'published' ? '/family/memories/$memoryId/preview' : '/family/memories/$memoryId'}
              params={{ memoryId: m.id }}
              className={cn(glass, 'block p-4 hover:bg-hc-nav-active', focusRing)}
            >
              <img src={m.cover_url} alt="" className="aspect-[3/2] w-full rounded-hc-photo object-cover" />
              <span className={cn(display, 'mt-3 block text-hc-step')}>{m.title}</span>
              {m.description && <p className="mt-2 text-hc-body">{m.description}</p>}
              <span className="mt-1 block text-hc-meta text-hc-muted">
                {MEMORY_STATUS_LABELS[m.status]}
                {m.status === 'published' && m.session_count > 0 && ` · ouvert ${m.session_count} fois`}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
