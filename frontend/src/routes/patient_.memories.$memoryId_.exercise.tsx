import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Heart, Mic, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { FormError } from '@/components/field'
import { focusRing, sessionButton } from '@/components/hippocampe'
import { Tablette } from '@/components/tablette'
import { type MemoryDetail, useMemory, usePatientMemories } from '@/hooks/memories'
import { useSendMessage } from '@/hooks/messages'
import { formatTime, useRecorder } from '@/hooks/recorder'
import { type AnswerResult, type SessionStarted, useAnswer, useQuitSession, useStartSession } from '@/hooks/sessions'
import { requireSpace } from '@/lib/guards'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/patient_/memories/$memoryId_/exercise')({
  beforeLoad: ({ context }) => requireSpace(context.queryClient, '/patient'),
  component: ExercisePage,
})

const ink = 'bg-hc-ink text-hc-paper shadow-hc-action'

type Answered = AnswerResult & { chosen: string }

function ExercisePage() {
  const { memoryId } = Route.useParams()
  const { data: memory, error } = useMemory(memoryId)
  const [done, setDone] = useState(false)
  if (!memory)
    return (
      <Tablette>
        <p role="status">{error?.message ?? 'Chargement…'}</p>
      </Tablette>
    )
  return (
    <Tablette>{done ? <End memory={memory} /> : <Questions memory={memory} onDone={() => setDone(true)} />}</Tablette>
  )
}

/** After the film, its photo slides up into a banner and the questions rise below it, one at a time. */
function Questions({ memory, onDone }: { memory: MemoryDetail; onDone: () => void }) {
  const navigate = useNavigate()
  const { data: library } = usePatientMemories(memory.patient_id)
  const cover = library?.find((m) => m.id === memory.id)?.cover_url
  const start = useStartSession(memory.id)
  const answer = useAnswer()
  const quit = useQuitSession()
  const [session, setSession] = useState<SessionStarted | null>(null)
  const [index, setIndex] = useState(0)
  const [answered, setAnswered] = useState<Answered | null>(null)
  const shownAt = useRef(0) // when the current question appeared: the response time is measured here
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return // StrictMode runs effects twice: one attempt only
    started.current = true
    start.mutate(undefined, {
      onSuccess: (s) => {
        setSession(s)
        shownAt.current = performance.now()
      },
    })
  }, [start])

  const question = session?.exercise.questions[index]

  const choose = (optionId: string) => {
    if (!session || !question || answered || answer.isPending) return
    const response_ms = Math.round(performance.now() - shownAt.current)
    answer.mutate(
      { sessionId: session.id, question_id: question.id, option_id: optionId, response_ms },
      {
        onSuccess: (r) => setAnswered({ ...r, chosen: optionId }),
      },
    )
  }

  const next = () => {
    if (answered?.session.status === 'completed') return onDone()
    setIndex((i) => i + 1)
    setAnswered(null)
    shownAt.current = performance.now()
  }

  const leave = () => {
    const current = answered?.session ?? session
    if (current?.status === 'in_progress') quit.mutate(current.id, { onSuccess: () => navigate({ to: '/patient' }) })
    else navigate({ to: '/patient' })
  }

  const rightText = question?.options.find((o) => o.id === answered?.answer_id)?.text
  return (
    <div className="mamie-question">
      <button className="live-quit" onClick={leave} disabled={start.isPending || quit.isPending || answer.isPending}>
        Quitter
      </button>
      <div className="mamie-question-photo">{cover && <img src={cover} alt={memory.title} />}</div>
      <section className="mamie-prompt">
        <div className="mamie-byline">
          <span>{memory.narrator_name} te demande :</span>
        </div>
        {question && (
          <>
            {/* The h1 stays as the live region; the keyed span remounts so each new question replays its entrance. */}
            <h1 aria-live="polite">
              <span key={question.id}>{question.prompt}</span>
            </h1>
            {answered ? (
              <div className="mamie-feedback">
                <p role="status">{answered.correct ? 'Oui, c’est ça !' : 'C’était : ' + rightText + '.'}</p>
                <button className="mamie-action" onClick={next}>
                  {answered.session.status === 'completed' ? 'Terminer' : 'Continuer'}
                </button>
              </div>
            ) : (
              <div className="mamie-options">
                {question.options.map((o) => (
                  <button
                    key={o.id}
                    className="mamie-action light"
                    disabled={answer.isPending || quit.isPending}
                    onClick={() => choose(o.id)}
                  >
                    {o.text}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
        <FormError error={start.error ?? answer.error ?? quit.error} />
      </section>
    </div>
  )
}

const MAX_MESSAGE_SECONDS = 60

/** The relative's portrait comes back: send them a bisou or a short voice message, or simply leave. */
function End({ memory }: { memory: MemoryDetail }) {
  const navigate = useNavigate()
  const send = useSendMessage(memory.patient_id)
  const rec = useRecorder(MAX_MESSAGE_SECONDS)
  const [recordMode, setRecordMode] = useState(false)
  const author = memory.author_name

  useEffect(() => {
    if (!send.isSuccess) return
    const t = setTimeout(() => navigate({ to: '/patient' }), 2000)
    return () => clearTimeout(t)
  }, [send.isSuccess, navigate])

  const title = send.isSuccess
    ? `${author} va recevoir votre ${send.data.kind === 'bisou' ? 'bisou' : 'message'}.`
    : recordMode
      ? rec.recording
        ? 'Parlez, je vous écoute.'
        : rec.sample
          ? `Envoyer ce message à ${author} ?`
          : `Votre message pour ${author}`
      : `${author} pense à toi.`

  return (
    <div className="mamie-end" data-sent={send.isSuccess || undefined}>
      <span className="live-monogram">{author[0]}</span>
      <h1 aria-live="polite">{title}</h1>
      {!send.isSuccess && !recordMode && <p>Tu veux lui envoyer un bisou ?</p>}
      {!send.isSuccess && !recordMode && (
        <div className="mamie-end-actions flex-wrap justify-center">
          <button
            type="button"
            className="mamie-action"
            disabled={send.isPending}
            onClick={() => send.mutate({ kind: 'bisou', memoryId: memory.id })}
          >
            <Heart className="size-7" aria-hidden /> Envoyer un bisou
          </button>
          <button
            type="button"
            className="mamie-action light"
            onClick={() => {
              setRecordMode(true)
              rec.start()
            }}
          >
            <Mic className="size-7" aria-hidden /> Laisser un message
          </button>
          <button type="button" className="mamie-action light" onClick={() => navigate({ to: '/patient' })}>
            Pas maintenant
          </button>
        </div>
      )}
      {!send.isSuccess && recordMode && rec.recording && (
        <div className="grid justify-items-center gap-4">
          <button
            type="button"
            aria-label="Terminer le message"
            onClick={rec.stop}
            className={cn('grid size-32 place-items-center rounded-full', ink, focusRing)}
          >
            <Square className="size-10" aria-hidden />
          </button>
          <p className="text-hc-session-body tabular-nums text-hc-muted">
            {formatTime(rec.seconds)} / {formatTime(MAX_MESSAGE_SECONDS)}
          </p>
        </div>
      )}
      {!send.isSuccess && recordMode && !rec.recording && rec.sample && (
        <div className="grid justify-items-center gap-6">
          <audio controls src={rec.sample.url} aria-label="Réécouter votre message" className="w-96" />
          <div className="flex flex-wrap justify-center gap-4">
            <button
              type="button"
              className={cn(sessionButton, ink)}
              disabled={send.isPending}
              onClick={() => rec.sample && send.mutate({ kind: 'voice', memoryId: memory.id, audio: rec.sample.blob })}
            >
              Envoyer
            </button>
            <button type="button" className="mamie-action light" onClick={rec.start}>
              Recommencer
            </button>
          </div>
        </div>
      )}
      {recordMode && !rec.recording && !rec.sample && rec.error && (
        <button type="button" className="mamie-action light" onClick={() => setRecordMode(false)}>
          Retour
        </button>
      )}
      <FormError error={rec.error ?? send.error} />
    </div>
  )
}
