import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { Check, LoaderCircle, X } from 'lucide-react'
import { useEffect } from 'react'
import { FormError } from '@/components/field'
import { FamilyShell, glass, PageHeader, primaryButton } from '@/components/hippocampe'
import { type MemoryStatus, type Step, useGenerate, useGeneration, useMemory, usePatientMemories } from '@/hooks/memories'
import { requireSpace } from '@/lib/guards'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/family_/memories/$memoryId')({
  beforeLoad: ({ context }) => requireSpace(context.queryClient, '/family'),
  component: GenerationPage,
})

const STEP_LABELS: Record<string, string> = {
  narration: 'Écriture du script',
  animation: 'Animation de la photo',
  tts: 'Lecture du script avec la voix choisie',
  ambience: 'Ambiance sonore',
  exercise: 'Création des questions',
  assembly: 'Assemblage du film',
}

const TITLES: Record<MemoryStatus, string> = {
  draft: 'Prêt à générer',
  generating: 'Votre souvenir prend forme',
  ready: 'Votre souvenir est prêt',
  published: 'Votre souvenir est envoyé',
  failed: 'La génération a échoué',
}

const HELP: Record<MemoryStatus, string> = {
  draft: 'Les photos et le récit sont enregistrés. Lancez la génération du film et des questions.',
  generating: "Vous pouvez fermer cette page, la génération continue sans vous. L'aperçu s'ouvrira ici dès qu'il sera prêt.",
  ready: "Vérifiez le film et les questions avant de l'envoyer.",
  published: 'Il est visible sur la tablette.',
  failed: 'Vous pouvez la relancer : les étapes réussies sont conservées.',
}

const stepLabel = (s: Step) => (s.step === 'animation' ? `${STEP_LABELS.animation} ${s.item_index + 1}` : STEP_LABELS[s.step])

function GenerationPage() {
  const { memoryId } = Route.useParams()
  const navigate = useNavigate()
  const { data: memory } = useMemory(memoryId)
  const { data: generation } = useGeneration(memoryId)
  const generate = useGenerate(memoryId)
  const status = generation?.status
  const steps = generation?.steps ?? []
  const done = steps.filter((s) => s.status === 'succeeded').length

  useEffect(() => {
    if (status === 'ready') navigate({ to: '/family/memories/$memoryId/preview', params: { memoryId }, replace: true })
  }, [status, memoryId, navigate])

  return (
    <FamilyShell active="/family/memories/new">
      {() => (
        <>
          <PageHeader above={memory?.title} title={status ? TITLES[status] : ' '} />
          <div className="grid gap-hc-desktop-gap lg:grid-cols-[3fr_2fr]">
            <div className={cn(glass, 'grid content-start gap-4 p-hc-panel')}>
              {memory && <Cover patientId={memory.patient_id} memoryId={memoryId} generating={status === 'generating'} />}
              <p className="text-hc-body text-hc-muted" aria-live="polite">
                {status && HELP[status]}
              </p>
              {status === 'failed' && generation?.job?.error && <p className="text-hc-meta text-destructive">{generation.job.error}</p>}
              <FormError error={generate.error} />
              {(status === 'draft' || status === 'failed') && (
                <button type="button" className={cn(primaryButton, 'justify-self-start')} onClick={() => generate.mutate()} disabled={generate.isPending}>
                  {status === 'failed' ? 'Relancer la génération' : 'Générer le souvenir'}
                </button>
              )}
              {status === 'published' && (
                <Link to="/family/memories/$memoryId/preview" params={{ memoryId }} className={cn(primaryButton, 'justify-self-start')}>
                  Voir le souvenir
                </Link>
              )}
            </div>
            {steps.length > 0 && (
              <section className={cn(glass, 'p-hc-panel')}>
                <h2 className="text-hc-meta text-hc-muted">
                  {done} étape{done === 1 ? '' : 's'} terminée{done === 1 ? '' : 's'} sur {steps.length}
                </h2>
                <ol className="mt-4 grid gap-3" aria-label="Étapes de la génération">
                  {steps.map((s) => (
                    <li key={`${s.step}-${s.item_index}`} className={cn('grid gap-1 text-hc-body', s.status === 'pending' && 'text-hc-muted')}>
                      <span className="flex min-h-hc-touch items-center gap-3">
                        <span className="grid size-7 shrink-0 place-items-center rounded-full border border-hc-ink/20">
                          {s.status === 'succeeded' && <Check className="size-4" aria-label="Terminé" />}
                          {s.status === 'running' && <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-label="En cours" />}
                          {s.status === 'failed' && <X className="size-4 text-destructive" aria-label="Échec" />}
                        </span>
                        <span className={cn(s.status === 'running' && 'font-medium')}>
                          {stepLabel(s)}
                          {s.mode === 'mock' && <span className="text-hc-meta text-hc-muted"> · simulé</span>}
                        </span>
                      </span>
                      {s.error && <span className="pl-10 text-hc-meta text-destructive">{s.error}</span>}
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </div>
        </>
      )}
    </FamilyShell>
  )
}

function Cover({ patientId, memoryId, generating }: { patientId: string; memoryId: string; generating: boolean }) {
  const { data: memories } = usePatientMemories(patientId)
  const cover = memories?.find((m) => m.id === memoryId)?.cover_url
  if (!cover) return null
  return (
    <img
      src={cover}
      alt=""
      className={cn('aspect-[3/2] w-full rounded-hc-photo object-cover', generating && 'animate-pulse motion-reduce:animate-none')}
    />
  )
}
