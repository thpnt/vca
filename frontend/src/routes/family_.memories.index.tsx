import { createFileRoute, Link } from '@tanstack/react-router'
import { Plus, X } from 'lucide-react'
import { useState } from 'react'
import {
  FamilyShell,
  focusRing,
  glass,
  NoPatientYet,
  PageHeader,
  primaryButton,
  secondaryButton,
} from '@/components/hippocampe'
import { type LibraryMemory, MEMORY_STATUS_LABELS, useDeleteMemory, usePatientMemories } from '@/hooks/memories'
import { requireSpace } from '@/lib/guards'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/family_/memories/')({
  beforeLoad: ({ context }) => requireSpace(context.queryClient, '/family'),
  component: MemoriesPage,
})

function MemoriesPage() {
  return (
    <FamilyShell active="/family/memories">
      {(patient) =>
        patient ? <Library key={patient.id} patientId={patient.id} name={patient.display_name} /> : <NoPatientYet />
      }
    </FamilyShell>
  )
}

function Library({ patientId, name }: { patientId: string; name: string }) {
  const [filter, setFilter] = useState('Tous')
  const { data: memories, error } = usePatientMemories(patientId)
  return (
    <>
      <PageHeader
        title="Vos souvenirs"
        lead={
          memories &&
          `${memories.length} souvenirs, dont ${memories.filter((m) => m.session_count > 0).length} déjà ouverts par ${name}.`
        }
        action={
          <Link to="/family/memories/new" className={primaryButton}>
            <Plus className="size-5" aria-hidden /> Créer un souvenir
          </Link>
        }
      />
      <div className="mm-tabs">
        {['Tous', 'Regardés', 'Programmés', 'Prêts', 'Brouillons'].map((f) => (
          <button
            key={f}
            className={'mm-chip ' + (filter === f ? 'on' : '')}
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
          >
            {f}
          </button>
        ))}
      </div>
      {error && <p role="alert">{error.message}</p>}
      {memories?.length === 0 && (
        <p className={cn(glass, 'p-hc-panel text-hc-lead text-hc-muted')}>Aucun souvenir pour le moment.</p>
      )}
      <ul className="mm-library">
        {memories
          ?.filter(
            (m) =>
              filter === 'Tous' ||
              (filter === 'Regardés' && m.session_count > 0) ||
              (filter === 'Programmés' && !!m.scheduled_for && Date.parse(m.scheduled_for) > Date.now()) ||
              (filter === 'Prêts' && m.status === 'ready') ||
              (filter === 'Brouillons' && m.status === 'draft'),
          )
          .map((m) => (
            <MemoryCard key={m.id} memory={m} patientId={patientId} name={name} />
          ))}
      </ul>
    </>
  )
}

/** The cross asks for confirmation on the card itself. A generating memory cannot be deleted (the worker is writing). */
function MemoryCard({ memory: m, patientId, name }: { memory: LibraryMemory; patientId: string; name: string }) {
  const [confirming, setConfirming] = useState(false)
  const remove = useDeleteMemory(patientId)
  return (
    <li className="relative">
      <Link
        to={
          m.status === 'ready' || m.status === 'published'
            ? '/family/memories/$memoryId/preview'
            : '/family/memories/$memoryId'
        }
        params={{ memoryId: m.id }}
        className="mm-card block"
      >
        <img src={m.cover_url} alt="" className="aspect-[3/2] w-full rounded-hc-photo object-cover" />
        <h4>{m.title}</h4>
        <small>Raconté par {m.narrator_name}</small>
        <span className="mt-1 block text-hc-meta text-hc-muted">
          {m.scheduled_for && Date.parse(m.scheduled_for) > Date.now()
            ? 'Programmé ' + new Date(m.scheduled_for).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
            : MEMORY_STATUS_LABELS[m.status]}
          {m.status === 'published' && m.session_count > 0 && ` · ouvert ${m.session_count} fois`}
        </span>
      </Link>
      {m.status !== 'generating' && (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          aria-label={`Supprimer « ${m.title} »`}
          className={cn(
            'absolute top-6 right-6 grid size-hc-touch place-items-center rounded-hc-pill bg-hc-media-label text-hc-paper',
            focusRing,
          )}
        >
          <X className="size-5" aria-hidden />
        </button>
      )}
      {confirming && (
        <div
          role="alertdialog"
          aria-label={`Supprimer « ${m.title} » ?`}
          onKeyDown={(e) => e.key === 'Escape' && setConfirming(false)}
          className={cn(
            glass,
            'absolute inset-0 grid content-center justify-items-center gap-3 bg-hc-nav-active p-hc-panel text-center',
          )}
        >
          <p className={'font-hc-display text-hc-step'}>Supprimer ce souvenir ?</p>
          <p className="text-hc-body text-hc-muted">
            {m.session_count === 0 && 'Cette action est définitive.'}
            {m.session_count === 1 && `La séance de ${name} sur ce souvenir sera aussi effacée.`}
            {m.session_count > 1 && `Les ${m.session_count} séances de ${name} sur ce souvenir seront aussi effacées.`}
          </p>
          {remove.error && <p className="text-hc-body text-destructive">{remove.error.message}</p>}
          <div className="mt-2 flex flex-wrap justify-center gap-3">
            <button type="button" autoFocus onClick={() => setConfirming(false)} className={secondaryButton}>
              Annuler
            </button>
            <button
              type="button"
              disabled={remove.isPending}
              onClick={() => remove.mutate(m.id)}
              className={primaryButton}
            >
              Supprimer
            </button>
          </div>
        </div>
      )}
    </li>
  )
}
