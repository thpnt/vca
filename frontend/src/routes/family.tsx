import { createFileRoute, Link } from '@tanstack/react-router'
import { Heart, Pause, Play, Plus } from 'lucide-react'
import { useRef, useState } from 'react'
import { display, FamilyShell, focusRing, PageHeader, primaryButton, secondaryButton } from '@/components/hippocampe'
import { CreatePatientForm } from '@/components/patient-forms'
import { type PatientRole, useMe } from '@/hooks/accounts'
import { useDashboard } from '@/hooks/dashboard'
import { type LibraryMemory, MEMORY_STATUS_LABELS, usePatientMemories } from '@/hooks/memories'
import { type PatientMessage, usePatientMessages } from '@/hooks/messages'
import type { Dashboard } from '@/lib/dashboard'
import { requireSpace } from '@/lib/guards'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/family')({
  beforeLoad: ({ context }) => requireSpace(context.queryClient, '/family'),
  component: Home,
})

const when = (iso: string) =>
  new Date(iso).toLocaleString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: 'numeric',
    minute: '2-digit',
  })

function Home() {
  const { data: me } = useMe()

  return (
    <FamilyShell active="/family">
      {(patient, select, patientCount) =>
        patient ? (
          <Overview key={patient.id} patient={patient} name={me?.profile.display_name ?? ''} />
        ) : (
          <>
            <PageHeader title={`Bonjour ${me?.profile.display_name ?? ''}.`} />
            <CreatePatientForm first={patientCount === 0} onCreated={select} />
          </>
        )
      }
    </FamilyShell>
  )
}

function Overview({ patient, name }: { patient: PatientRole; name: string }) {
  const { data: dashboard, error } = useDashboard(patient.id)
  const { data: memories, error: libraryError } = usePatientMemories(patient.id)
  if (error || libraryError) return <p role="alert">{(error ?? libraryError)?.message}</p>
  if (!dashboard || !memories) return <p>Chargement…</p>
  const last = dashboard.history[0]
  const newest = memories[0]
  const lastMemory = memories.find((m) => m.id === last?.memory_id)
  const showSession = lastMemory && Date.parse(last.started_at) >= Date.parse(newest.created_at)
  const featured = showSession ? lastMemory : newest

  return (
    <>
      <PageHeader
        title={`Bonjour ${name}.`}
        action={
          <Link to="/family/memories/new" className={primaryButton}>
            <Plus size={20} /> Créer un souvenir
          </Link>
        }
      />
      <div className="mm-home">
        {featured ? <FeaturedMemory memory={featured} session={showSession ? last : undefined} /> : <FirstSteps />}
        <Messages patient={patient} />
        <NextMemory memories={memories} />
      </div>
    </>
  )
}

function FeaturedMemory({ memory, session }: { memory: LibraryMemory; session?: Dashboard['history'][number] }) {
  const playable = memory.status === 'ready' || memory.status === 'published'
  const to = playable ? '/family/memories/$memoryId/preview' : '/family/memories/$memoryId'
  return (
    <article className="mm-card mm-last">
      <div className="mm-row">
        {session ? 'Dernière séance' : 'Dernier souvenir créé'}<small>{when(session?.started_at ?? memory.created_at)}</small>
      </div>
      <Link to={to} params={{ memoryId: memory.id }} className="mm-film" aria-label={'Voir ' + memory.title}>
        <img src={memory.cover_url} alt="" />
        {playable && <b>▶</b>}
      </Link>
      <h3>{memory.title}</h3>
      <div className="mm-score">
        {!session ? <small>{MEMORY_STATUS_LABELS[memory.status]}</small> : session.status === 'completed' ? (
          <>
            <strong>
              {session.score} sur {session.question_count}
            </strong>
            <small>
              questions reconnues.
              {session.answers.some((answer) => answer.with_hint && answer.correct) && ' Avec l’aide d’un indice.'}
            </small>
          </>
        ) : (
          <small>Séance inachevée.</small>
        )}
        {session ? (
          <Link className={secondaryButton} to="/family/dashboard">Voir la séance</Link>
        ) : (
          <Link className={secondaryButton} to={to} params={{ memoryId: memory.id }}>Ouvrir le souvenir</Link>
        )}
      </div>
    </article>
  )
}

function FirstSteps() {
  return (
    <article className="mm-card mm-last">
      <p className={cn(display, 'text-hc-step')}>
        Votre premier souvenir
      </p>
      <p className="mt-2 max-w-lg text-hc-body text-hc-muted">
        Quelques photos et le récit de la scène suffisent. Nous en faisons un petit film raconté avec votre voix, et trois questions.
      </p>
      <Link to="/family/memories/new" className={cn(primaryButton, 'mt-6')}>
        Créer un souvenir
      </Link>
    </article>
  )
}

function Messages({ patient }: { patient: PatientRole }) {
  const { data: messages, error } = usePatientMessages(patient.id)
  if (error)
    return (
      <article className="mm-card" role="alert">
        {error.message}
      </article>
    )
  const last = messages?.[0]
  return (
    <article className="mm-card mm-message">
      <h4>
        {last
          ? `${patient.display_name} vous a répondu · ${when(last.created_at)}`
          : `Les réponses de ${patient.display_name}`}
      </h4>
      {!last && (
        <p className="mt-3 text-hc-body text-hc-muted">
          Après une séance, ses bisous et ses messages vocaux arrivent ici.
        </p>
      )}
      {last?.transcript && <blockquote>« {last.transcript} »</blockquote>}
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
          <span
            key={i}
            style={{ height: h }}
            className={cn('w-[3px] rounded-full', i / BARS.length < progress ? 'bg-hc-ink' : 'bg-hc-audio-track')}
          />
        ))}
      </div>
      {duration !== null && <span className="text-hc-meta tabular-nums text-hc-muted">{clock(duration)}</span>}
    </div>
  )
}

function NextMemory({ memories }: { memories?: LibraryMemory[] }) {
  const scheduled = memories
    ?.filter((m) => m.upcoming)
    .sort((a, b) => Date.parse(a.scheduled_for!) - Date.parse(b.scheduled_for!))[0]
  const next = scheduled ?? memories?.find((m) => m.status === 'ready') ?? memories?.find((m) => m.status !== 'published')
  if (!next)
    return (
      <article className="mm-card mm-next">
        <h3>Prochain souvenir</h3>
        <small>Aucun souvenir en préparation.</small>
      </article>
    )
  const ready = next.status === 'ready' || next.status === 'published'
  return (
    <Link
      to={ready ? '/family/memories/$memoryId/preview' : '/family/memories/$memoryId'}
      params={{ memoryId: next.id }}
      className="mm-next live-next"
    >
      <img src={next.cover_url} alt="" />
      <div>
        <small>Prochain souvenir</small>
        <h2>{next.title}</h2>
        <small>{scheduled?.scheduled_for ? `${when(scheduled.scheduled_for)} · Raconté par ${scheduled.narrator_name}` : MEMORY_STATUS_LABELS[next.status]}</small>
      </div>
    </Link>
  )
}
