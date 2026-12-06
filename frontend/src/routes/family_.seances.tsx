import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { FamilyShell, NoPatientYet, PageHeader, primaryButton } from '@/components/hippocampe'
import { usePatient } from '@/hooks/accounts'
import { useDashboard } from '@/hooks/dashboard'
import { usePatientMemories } from '@/hooks/memories'
import type { DashboardSession } from '@/lib/dashboard'
import { requireSpace } from '@/lib/guards'

export const Route = createFileRoute('/family_/seances')({
  beforeLoad: ({ context }) => requireSpace(context.queryClient, '/family'),
  component: SessionsPage,
})
function SessionsPage() {
  return (
    <FamilyShell active="/family/seances">
      {(patient) =>
        patient ? <Week key={patient.id} id={patient.id} name={patient.display_name} /> : <NoPatientYet />
      }
    </FamilyShell>
  )
}
function sessionResult(session: DashboardSession) {
  if (session.status === 'in_progress') return 'En cours'
  if (session.status === 'abandoned') return 'Séance inachevée'
  if (session.score === 1 && session.answers.some((answer) => answer.correct && answer.with_hint)) {
    return 'Reconnu avec un indice'
  }
  if (session.score === session.question_count && session.answers.every((answer) => !answer.with_hint)) {
    return 'Reconnu seule'
  }
  return `${session.score} questions sur ${session.question_count}`
}

function Week({ id, name }: { id: string; name: string }) {
  const { data, error } = useDashboard(id)
  const patient = usePatient(id)
  const library = usePatientMemories(id)
  const ready = library.data?.find((m) => m.status === 'ready')
  const [offset, setOffset] = useState(0)
  const today = new Date()
  const days = Array.from(
    { length: 7 },
    (_, i) =>
      new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7) + offset * 7 + i),
  )
  const label = (d: Date) => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
  return (
    <>
      <PageHeader title="Les séances" lead={'Les souvenirs regardés par ' + name + '.'} />
      <div className="mm-sessions">
        <article className="mm-card mm-week">
          <div className="mm-row">
            Du {label(days[0])} au {label(days[6])}
            <div>
              <button aria-label="Semaine précédente" onClick={() => setOffset(offset - 1)}>
                ‹
              </button>
              <button aria-label="Semaine suivante" onClick={() => setOffset(offset + 1)}>
                ›
              </button>
            </div>
          </div>
          {error ? (
            <p role="alert">{error.message}</p>
          ) : data ? (
            days.map((d) => {
              const sessions = data.history.filter((s) => new Date(s.started_at).toDateString() === d.toDateString())
              const planned = library.data?.filter(
                (m) => m.scheduled_for && new Date(m.scheduled_for).toDateString() === d.toDateString(),
              ) ?? []
              return (
                <div
                  key={d.toISOString()}
                  className={'mm-dayrow ' + (d.toDateString() === today.toDateString() ? 'today' : '')}
                >
                  <strong>{d.getDate()}</strong>
                  <small>{d.toLocaleDateString('fr-FR', { weekday: 'long' })}</small>
                  <div>
                    {sessions.map((s) => (
                      <div className="mm-entry" key={s.id}>
                        <small>
                          {new Date(s.started_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                        </small>
                        {s.memory_title}
                        <small>{sessionResult(s)}</small>
                      </div>
                    ))}
                    {planned.map((m) => (
                      <div className="mm-entry warm" key={m.id}>
                        <small>{new Date(m.scheduled_for!).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</small>
                        {m.title}
                        <small>Programmé, raconté par {m.narrator_name}</small>
                      </div>
                    ))}
                    {!sessions.length && !planned.length && (
                      <small>Aucune séance enregistrée</small>
                    )}
                  </div>
                </div>
              )
            })
          ) : (
            <p>Chargement…</p>
          )}
        </article>
        <section>
          <article className="mm-card">
            <h4>Envoyer maintenant</h4>
            {library.error ? (
              <p role="alert">{library.error.message}</p>
            ) : ready ? (
              <>
                <div className="mm-send">
                  <img src={ready.cover_url} alt="" />
                  <div>
                    {ready.title}
                    <small>Raconté par {ready.narrator_name}</small>
                  </div>
                </div>
                <Link
                  className={primaryButton}
                  to="/family/memories/$memoryId/preview"
                  params={{ memoryId: ready.id }}
                  search={{ step: 'planning' }}
                >
                  Préparer l’envoi
                </Link>
              </>
            ) : (
              <small>{library.isPending ? 'Chargement…' : 'Aucun souvenir prêt à envoyer.'}</small>
            )}
          </article>
          <article className="mm-card">
            <h4>Rythme des séances</h4>
            <small>{patient.data?.session_rhythm ?? 'Aucun rythme de séance renseigné.'}</small>
          </article>
        </section>
      </div>
    </>
  )
}
