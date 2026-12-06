import { createFileRoute, Link } from '@tanstack/react-router'
import { FormError } from '@/components/field'
import { FamilyShell, PageHeader, primaryButton, secondaryButton } from '@/components/hippocampe'
import { useMe } from '@/hooks/accounts'
import { useMemory, usePublish } from '@/hooks/memories'
import { requireSpace } from '@/lib/guards'

export const Route = createFileRoute('/family_/memories/$memoryId_/preview')({
  beforeLoad: ({ context }) => requireSpace(context.queryClient, '/family'),
  validateSearch: (s: Record<string, unknown>): { step?: 'planning' } =>
    s.step === 'planning' ? { step: 'planning' } : {},
  component: Preview,
})
function Preview() {
  const { memoryId } = Route.useParams(),
    { step } = Route.useSearch()
  const navigate = Route.useNavigate()
  const { data: m, error } = useMemory(memoryId),
    publish = usePublish(memoryId),
    { data: me } = useMe()
  const patient = me?.patients.find((p) => p.id === m?.patient_id)
  return (
    <FamilyShell memoryPatientId={m?.patient_id} active="/family/memories">
      {() =>
        !m ? (
          <p role="status">{error?.message ?? 'Chargement…'}</p>
        ) : (
          <>
            <PageHeader
              title={m.status === 'published' ? m.title : 'Un nouveau souvenir'}
              action={
                <>
                  {step ? (
                    <button className={secondaryButton} onClick={() => navigate({ search: {} })}>
                      Retour
                    </button>
                  ) : (
                    <Link className={secondaryButton} to="/family/memories">
                      Souvenirs
                    </Link>
                  )}
                  {m.status === 'ready' &&
                    (step ? (
                      <button className={primaryButton} disabled={publish.isPending} onClick={() => publish.mutate()}>
                        Envoyer maintenant
                      </button>
                    ) : (
                      <button className={primaryButton} onClick={() => navigate({ search: { step: 'planning' } })}>
                        Continuer
                      </button>
                    ))}
                </>
              }
            />
            <div className="mm-steps" aria-label="Étapes de création">
              {['Les photos', 'Ton récit', 'Les questions', 'Planning'].map((l, i) => (
                <span key={l} className={'live-step ' + (i === (step ? 3 : 2) ? 'current' : '')}>
                  {i + 1}　{l}
                </span>
              ))}
            </div>
            <FormError error={publish.error} />
            <div className="mm-creation">
              <article className="mm-card mm-preview">
                {m.film_url && (
                  <video controls playsInline src={m.film_url} aria-label={m.title} className="w-full rounded-xl" />
                )}
                <h2>{m.title}</h2>
                <p>Voix de {m.narrator_name}</p>
                {m.script && (
                  <details>
                    <summary>Lire le récit</summary>
                    <p>{m.script}</p>
                  </details>
                )}
              </article>
              {step ? (
                <section className="mm-plan">
                  <h4>Avec la voix de qui ?</h4>
                  <div className="mm-card">{m.narrator_name}</div>
                  <h4>Dans quelle séance ?</h4>
                  <p>La programmation par créneau est indisponible.</p>
                  <small>
                    {m.status === 'published'
                      ? 'Souvenir publié.'
                      : `L’envoi immédiat rend le souvenir disponible sur la tablette de ${patient?.display_name ?? 'votre proche'}.`}
                  </small>
                </section>
              ) : (
                <section className="mm-editor">
                  <h4>Les questions proposées</h4>
                  <small>Questions générées pour ce souvenir · lecture seule</small>
                  {m.exercise?.questions.map((q, i) => (
                    <article className="mm-card" key={q.id}>
                      <small>Question {i + 1}</small>
                      <h4>{q.prompt}</h4>
                      {q.options.map((o) => (
                        <div className="live-option" key={o.id}>
                          {o.text}
                          {o.id === q.answer_id && <span>Bonne réponse</span>}
                        </div>
                      ))}
                    </article>
                  ))}
                </section>
              )}
            </div>
          </>
        )
      }
    </FamilyShell>
  )
}
