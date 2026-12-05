import { createFileRoute, Link } from '@tanstack/react-router'
import { Check, Heart, Lightbulb, Pause, Play, Plus, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { display, FamilyShell, focusRing, glass, PageHeader, primaryButton, secondaryButton } from '@/components/hippocampe'
import { CreatePatientForm } from '@/components/patient-forms'
import { type PatientRole, useMe } from '@/hooks/accounts'
import { useDashboard } from '@/hooks/dashboard'
import { type LibraryMemory, MEMORY_STATUS_LABELS, usePatientMemories } from '@/hooks/memories'
import { type PatientMessage, usePatientMessages } from '@/hooks/messages'
import type { Dashboard, DashboardSession } from '@/lib/dashboard'
import { requireSpace } from '@/lib/guards'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/family')({
  beforeLoad: ({ context }) => requireSpace(context.queryClient, '/family'),
  component: Home,
})

const when = (iso: string) => new Date(iso).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })

function Home() {
  const { data: me } = useMe()
  const [today] = useState(() => new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))

  return (
    <FamilyShell active="/family">
      {(patient, select, patientCount) => (
        <>
          <PageHeader
            above={today}
            title={`Bonjour ${me?.profile.display_name ?? ''}`}
            action={
              patient && (
                <Link to="/family/memories/new" className={primaryButton}>
                  <Plus className="size-5" aria-hidden /> Créer un souvenir
                </Link>
              )
            }
          />
          {patient ? <Overview key={patient.id} patient={patient} /> : <CreatePatientForm first={patientCount === 0} onCreated={select} />}
        </>
      )}
    </FamilyShell>
  )
}

function Overview({ patient }: { patient: PatientRole }) {
  const { data: dashboard } = useDashboard(patient.id)
  const { data: memories } = usePatientMemories(patient.id)
  const last = dashboard?.history[0]
  const cover = memories?.find((m) => m.id === last?.memory_id)?.cover_url

  return (
    <>
      <p className="-mt-4 mb-8 max-w-2xl text-hc-lead text-hc-muted">
        {last
          ? last.status === 'completed'
            ? `${patient.display_name} a regardé « ${last.memory_title} » et a trouvé ${last.score} réponse${last.score === 1 ? '' : 's'} sur ${last.question_count} du premier coup.`
            : `${patient.display_name} a ouvert « ${last.memory_title} » sans aller jusqu'au bout des questions.`
          : `Quand ${patient.display_name} aura regardé un souvenir, vous verrez ici comment s'est passée la séance.`}
      </p>
      <div className="grid gap-hc-desktop-gap lg:grid-cols-[2fr_1fr]">
        {last ? <LastSession session={last} cover={cover} /> : <FirstSteps memories={memories} />}
        <div className="grid content-start gap-hc-desktop-gap">
          <Messages patient={patient} />
          <NextMemory memories={memories} />
        </div>
      </div>
    </>
  )
}

/** One line per question: found alone, with a hint, or not that day. */
function outcomes(session: DashboardSession) {
  const byQuestion = new Map<string, DashboardSession['answers']>()
  for (const a of session.answers) byQuestion.set(a.question_id, [...(byQuestion.get(a.question_id) ?? []), a])
  return [...byQuestion.values()].map((answers) => {
    const last = answers[answers.length - 1]
    const outcome: keyof typeof OUTCOME = last.correct ? (last.attempt === 1 ? 'alone' : 'hint') : answers.length === 2 ? 'missed' : 'pending'
    return { id: last.question_id, text: last.answer_text, outcome }
  })
}

const OUTCOME = {
  alone: { label: 'Trouvée seule', icon: Check },
  hint: { label: 'Avec un indice', icon: Lightbulb },
  missed: { label: 'Pas ce jour-là', icon: X },
  pending: { label: 'Laissée en cours', icon: X },
} as const

function LastSession({ session, cover }: { session: Dashboard['history'][number]; cover?: string }) {
  const minutes = session.duration_ms === null ? null : Math.max(1, Math.round(session.duration_ms / 60000))
  return (
    <article className={cn(glass, 'p-hc-panel')}>
      <h2 className="text-hc-meta text-hc-muted">Dernière séance · {when(session.started_at)}</h2>
      <div className="mt-4 grid gap-6 md:grid-cols-[1.2fr_1fr]">
        {cover && <img src={cover} alt="" className="aspect-[4/3] w-full rounded-hc-photo object-cover" />}
        <div className="flex flex-col">
          <p className={cn(display, 'text-hc-step')}>{session.memory_title}</p>
          <p className="mt-2 text-hc-body text-hc-muted">
            {session.question_count} questions{minutes && `, ${minutes} min`}
            {session.status === 'abandoned' && ', arrêtée avant la fin'}.
          </p>
          <ul className="mt-6 grid gap-3 text-hc-body">
            {outcomes(session).map((o) => {
              const { label, icon: Icon } = OUTCOME[o.outcome]
              return (
                <li key={o.id} className={cn('flex items-center gap-3', o.outcome === 'missed' && 'text-hc-muted')}>
                  <Icon className="size-5 shrink-0" aria-hidden /> {label} : {o.text}
                </li>
              )
            })}
          </ul>
          <Link to="/family/dashboard" className={cn(secondaryButton, 'mt-6 self-start md:mt-auto')}>
            Voir le suivi
          </Link>
        </div>
      </div>
    </article>
  )
}

function FirstSteps({ memories }: { memories?: LibraryMemory[] }) {
  return (
    <article className={cn(glass, 'p-hc-panel')}>
      <p className={cn(display, 'text-hc-step')}>{memories?.length ? 'Aucune séance pour le moment' : 'Votre premier souvenir'}</p>
      <p className="mt-2 max-w-lg text-hc-body text-hc-muted">
        {memories?.length
          ? "Envoyez un souvenir prêt : il apparaîtra sur la tablette, avec ses questions."
          : 'Quelques photos et le récit de la scène suffisent. Nous en faisons un petit film raconté avec votre voix, et trois questions.'}
      </p>
      <Link to="/family/memories/new" className={cn(primaryButton, 'mt-6')}>
        Créer un souvenir
      </Link>
    </article>
  )
}

function Messages({ patient }: { patient: PatientRole }) {
  const { data: messages } = usePatientMessages(patient.id)
  const last = messages?.[0]
  return (
    <article className={cn(glass, 'p-hc-panel')}>
      <h2 className="text-hc-meta text-hc-muted">
        {last ? `${patient.display_name} vous a répondu · ${when(last.created_at)}` : `Les réponses de ${patient.display_name}`}
      </h2>
      {!last && <p className="mt-3 text-hc-body text-hc-muted">Après une séance, ses bisous et ses messages vocaux arrivent ici.</p>}
      {last?.kind === 'voice' && last.audio_url && <VoiceMessage url={last.audio_url} />}
      {last?.kind === 'bisou' && <Bisou message={last} name={patient.display_name} />}
    </article>
  )
}

function Bisou({ message, name }: { message: PatientMessage; name: string }) {
  return (
    <p className="mt-4 flex items-center gap-3 text-hc-body">
      <span className="grid size-hc-touch shrink-0 place-items-center rounded-full bg-hc-ink text-hc-paper">
        <Heart className="size-5" aria-hidden />
      </span>
      {name} vous envoie un bisou{message.memory_title && ` après « ${message.memory_title} »`}.
    </p>
  )
}

const BARS = Array.from({ length: 36 }, (_, i) => 6 + Math.round(Math.abs(Math.sin(i * 1.7)) * 18))
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`

/** A round play button and a waveform that fills as the message plays. */
function VoiceMessage({ url }: { url: string }) {
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState<number | null>(null)
  return (
    <div className="mt-4 flex items-center gap-3">
      <audio
        ref={audio}
        src={url}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onLoadedMetadata={(e) => Number.isFinite(e.currentTarget.duration) && setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => setProgress(e.currentTarget.currentTime / (e.currentTarget.duration || 1))}
      />
      <button
        type="button"
        aria-label={playing ? 'Mettre le message en pause' : 'Écouter le message'}
        onClick={() => (audio.current?.paused ? audio.current.play() : audio.current?.pause())}
        className={cn('grid size-hc-touch shrink-0 place-items-center rounded-full bg-hc-ink text-hc-paper', focusRing)}
      >
        {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
      </button>
      <div aria-hidden className="flex h-7 flex-1 items-center gap-[3px]">
        {BARS.map((h, i) => (
          <span key={i} style={{ height: h }} className={cn('w-[3px] rounded-full', i / BARS.length < progress ? 'bg-hc-ink' : 'bg-hc-audio-track')} />
        ))}
      </div>
      {duration !== null && <span className="text-hc-meta tabular-nums text-hc-muted">{clock(duration)}</span>}
    </div>
  )
}

function NextMemory({ memories }: { memories?: LibraryMemory[] }) {
  const next = memories?.find((m) => m.status !== 'published')
  if (!next) return null
  const ready = next.status === 'ready'
  return (
    <article className={cn(glass, 'p-hc-panel')}>
      <h2 className="text-hc-meta text-hc-muted">Prochain souvenir</h2>
      <img src={next.cover_url} alt="" className="mt-4 aspect-[5/3] w-full rounded-hc-photo object-cover" />
      <p className={cn(display, 'mt-4 text-hc-step')}>{next.title}</p>
      <p className="mt-1 text-hc-body text-hc-muted">{MEMORY_STATUS_LABELS[next.status]}</p>
      <Link
        to={ready ? '/family/memories/$memoryId/preview' : '/family/memories/$memoryId'}
        params={{ memoryId: next.id }}
        className={cn(secondaryButton, 'mt-4 w-full')}
      >
        {ready ? "Voir l'aperçu" : 'Voir la génération'}
      </Link>
    </article>
  )
}

