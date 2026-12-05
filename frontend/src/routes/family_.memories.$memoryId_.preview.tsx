import { createFileRoute, Link } from '@tanstack/react-router'
import { Check } from 'lucide-react'
import { FormError } from '@/components/field'
import { display, FamilyShell, glass, PageHeader, primaryButton, secondaryButton } from '@/components/hippocampe'
import { useMe } from '@/hooks/accounts'
import { type MemoryDetail, useMemory, usePublish } from '@/hooks/memories'
import { requireSpace } from '@/lib/guards'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/family_/memories/$memoryId_/preview')({
  beforeLoad: ({ context }) => requireSpace(context.queryClient, '/family'),
  component: PreviewPage,
})

function above(m: MemoryDetail) {
  if (m.status === 'published' && m.published_at) return `Envoyé le ${new Date(m.published_at).toLocaleDateString('fr-FR')}`
  if (m.status === 'ready') return 'Aperçu, visible par vous seul'
  return "Ce souvenir n'est pas encore prêt"
}

function PreviewPage() {
  const { memoryId } = Route.useParams()
  const { data: me } = useMe()
  const { data: memory } = useMemory(memoryId)
  const publish = usePublish(memoryId)
  const patientName = me?.patients.find((p) => p.id === memory?.patient_id)?.display_name ?? 'le patient'

  return (
    <FamilyShell active="/family/memories/new">
      {() =>
        memory && (
          <>
            <PageHeader
              above={above(memory)}
              title={memory.title}
              action={
                <div className="flex flex-wrap gap-3">
                  <Link to="/family/memories" className={secondaryButton}>
                    Retour aux souvenirs
                  </Link>
                  {memory.status === 'ready' && (
                    <button type="button" className={primaryButton} onClick={() => publish.mutate()} disabled={publish.isPending}>
                      Envoyer à {patientName}
                    </button>
                  )}
                </div>
              }
            />
            <FormError error={publish.error} />
            <div className="grid gap-hc-desktop-gap lg:grid-cols-[3fr_2fr]">
              <div className="grid content-start gap-hc-desktop-gap">
                {memory.film_url && (
                  <video src={memory.film_url} controls playsInline aria-label="Film du souvenir" className="aspect-video w-full rounded-hc-photo bg-hc-ink" />
                )}
                {memory.status === 'ready' && (
                  <p className="text-hc-meta text-hc-muted">
                    Une fois envoyé, le souvenir apparaît sur la tablette de {patientName} et ne peut plus être modifié.
                  </p>
                )}
                {memory.script && (
                  <section className={cn(glass, 'p-hc-panel')}>
                    <h2 className={cn(display, 'text-hc-step')}>Le script lu par {memory.narrator_name}</h2>
                    <p className="mt-3 whitespace-pre-line text-hc-body">{memory.script}</p>
                  </section>
                )}
              </div>
              {memory.exercise && (
                <section className={cn(glass, 'p-hc-panel')}>
                  <h2 className={cn(display, 'text-hc-step')}>
                    Les {memory.exercise.questions.length} questions
                  </h2>
                  <ol className="mt-4 grid gap-6">
                    {memory.exercise.questions.map((q, i) => (
                      <li key={q.id}>
                        <p className="text-hc-body font-medium">
                          {i + 1}. {q.prompt}
                        </p>
                        <ul className="mt-2 grid grid-cols-2 gap-2 text-hc-body">
                          {q.options.map((o) => (
                            <li
                              key={o.id}
                              className={cn('flex items-center gap-2 rounded-hc-card px-3 py-2', o.id === q.answer_id ? 'bg-hc-paper font-medium' : 'text-hc-muted')}
                            >
                              {o.id === q.answer_id && <Check className="size-4 shrink-0" aria-hidden />}
                              {o.text}
                              {o.id === q.answer_id && <span className="sr-only"> (bonne réponse)</span>}
                            </li>
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ol>
                </section>
              )}
            </div>
          </>
        )
      }
    </FamilyShell>
  )
}
