import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Check, Heart, Mic, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { FormError } from '@/components/field'
import { display, focusRing, Rings, sessionButton } from '@/components/hippocampe'
import { useMe } from '@/hooks/accounts'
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

const ease = 'ease-[cubic-bezier(0.23,1,0.32,1)]'
const rise = 'animate-in fade-in slide-in-from-bottom-12 fill-mode-backwards duration-500 motion-reduce:animate-none'
const ink = 'bg-hc-ink text-hc-paper shadow-hc-action'

type Answered = AnswerResult & { chosen: string }

function ExercisePage() {
  const { memoryId } = Route.useParams()
  const { data: memory } = useMemory(memoryId)
  const [done, setDone] = useState(false)
  if (!memory) return <div className="min-h-svh bg-hc-session" />
  return (
    <div className="min-h-svh bg-hc-session font-hc-ui text-hc-ink">
      {done ? <End memory={memory} /> : <Questions memory={memory} onDone={() => setDone(true)} />}
    </div>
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
  const [first, setFirst] = useState<Answered | null>(null)
  const [second, setSecond] = useState<Answered | null>(null)
  const shownAt = useRef(0) // when the current question (or its hint) appeared: the response time is measured here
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
  const final = second ?? (first?.correct ? first : null)
  const hint = first && !first.correct ? first.hint : null

  const choose = (optionId: string) => {
    if (!session || !question || final || answer.isPending) return
    const response_ms = Math.round(performance.now() - shownAt.current)
    answer.mutate(
      { sessionId: session.id, question_id: question.id, option_id: optionId, response_ms },
      {
        onSuccess: (r) => {
          if (first) return setSecond({ ...r, chosen: optionId })
          setFirst({ ...r, chosen: optionId })
          shownAt.current = performance.now()
        },
      },
    )
  }

  const next = () => {
    if (final?.session.status === 'completed') return onDone()
    setIndex((i) => i + 1)
    setFirst(null)
    setSecond(null)
    shownAt.current = performance.now()
  }

  const leave = () => {
    const current = (second ?? first)?.session ?? session
    if (current?.status === 'in_progress') quit.mutate(current.id, { onSettled: () => navigate({ to: '/patient' }) })
    else navigate({ to: '/patient' })
  }

  const entered = !!question
  const rightText = question?.options.find((o) => o.id === final?.answer_id)?.text

  return (
    <div className="flex min-h-svh flex-col">
      <div className={cn('relative shrink-0 transition-all duration-700 motion-reduce:transition-none', ease, entered ? 'h-[30svh] px-8 pt-8' : 'h-svh')}>
        {cover && (
          <img
            src={cover}
            alt={memory.title}
            className={cn('size-full object-cover transition-[border-radius] duration-700', entered ? 'rounded-hc-photo' : 'rounded-none')}
          />
        )}
        <button
          type="button"
          onClick={leave}
          disabled={quit.isPending}
          className={cn('absolute top-12 right-12 min-h-hc-touch rounded-hc-pill bg-hc-media-label px-5 text-hc-lead text-hc-paper', focusRing)}
        >
          Quitter
        </button>
      </div>
      <FormError error={start.error} />
      {session && question && (
        <div key={index} className="flex flex-1 flex-col px-8 pt-6 pb-8">
          <p className={cn(rise, 'text-hc-lead text-hc-muted')} style={{ animationDelay: '350ms' }}>
            Question {index + 1} sur {session.question_count}
          </p>
          <h1 className={cn(rise, display, 'mt-2 text-hc-question')} style={{ animationDelay: '400ms' }}>
            {question.prompt}
          </h1>
          <ul className="mt-6 grid grid-cols-2 gap-4">
            {question.options.map((o, i) => {
              const right = final?.answer_id === o.id
              const ruledOut = (!!hint && !hint.includes(o.id)) || (!!final && !right)
              const missed = (first?.chosen === o.id && !first.correct) || (second?.chosen === o.id && !second.correct)
              return (
                <li key={o.id} className={rise} style={{ animationDelay: `${480 + i * 60}ms` }}>
                  <button
                    type="button"
                    aria-disabled={!!final || ruledOut}
                    onClick={() => !ruledOut && choose(o.id)}
                    className={cn(
                      'flex min-h-hc-session-action w-full items-center gap-4 rounded-hc-card border px-6 text-left text-hc-session-body transition-[background-color,color,opacity,transform] duration-300 active:scale-[0.98]',
                      focusRing,
                      right
                        ? 'border-hc-ink bg-hc-ink text-hc-paper'
                        : missed
                          ? 'border-hc-muted/40 bg-hc-paper text-hc-muted'
                          : ruledOut
                            ? 'border-hc-glass-edge bg-hc-paper/50 opacity-40'
                            : 'border-hc-glass-edge bg-hc-paper/85 shadow-hc-glass',
                    )}
                  >
                    <span className="flex-1">{o.text}</span>
                    {right && (
                      <span className="grid size-9 place-items-center rounded-full bg-hc-paper text-hc-ink">
                        <Check className="size-5" aria-label="Bonne réponse" />
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
          <div className="mt-6 flex min-h-hc-session-action items-center justify-between gap-6" aria-live="polite">
            {hint && !final && <p className={cn(rise, 'text-hc-session-body')}>Un indice : c'est l'une de ces deux réponses.</p>}
            {final && (
              <>
                <p className={cn(rise, 'text-hc-session-body')}>
                  {final.correct ? (second ? "Oui, c'est bien ça." : 'Oui, bravo.') : `C'était : ${rightText}.`}
                </p>
                <button type="button" className={cn(rise, sessionButton, ink)} onClick={next}>
                  {final.session.status === 'completed' ? 'Terminer' : 'Suivante'}
                </button>
              </>
            )}
          </div>
          <FormError error={answer.error} />
        </div>
      )}
    </div>
  )
}

const MAX_MESSAGE_SECONDS = 60

/** The relative's portrait comes back: send them a bisou or a short voice message, or simply leave. */
function End({ memory }: { memory: MemoryDetail }) {
  const navigate = useNavigate()
  const { data: me } = useMe()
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
      : `Merci ${me?.profile.display_name ?? ''}. Voulez-vous envoyer un bisou à ${author} ?`

  return (
    <div className="grid min-h-svh content-center justify-items-center gap-8 px-8 text-center">
      <Rings name={author} />
      <h1 className={cn(display, 'max-w-3xl text-hc-question')} aria-live="polite">
        {title}
      </h1>
      {!send.isSuccess && !recordMode && (
        <div className="flex flex-wrap justify-center gap-4">
          <button type="button" className={cn(sessionButton, ink)} disabled={send.isPending} onClick={() => send.mutate({ kind: 'bisou', memoryId: memory.id })}>
            <Heart className="size-7" aria-hidden /> Envoyer un bisou
          </button>
          <button
            type="button"
            className={cn(sessionButton, 'bg-hc-paper text-hc-ink')}
            onClick={() => {
              setRecordMode(true)
              rec.start()
            }}
          >
            <Mic className="size-7" aria-hidden /> Laisser un message
          </button>
          <button type="button" className={cn(sessionButton, 'bg-hc-paper/60 text-hc-ink')} onClick={() => navigate({ to: '/patient' })}>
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
            <button type="button" className={cn(sessionButton, 'bg-hc-paper text-hc-ink')} onClick={rec.start}>
              Recommencer
            </button>
          </div>
        </div>
      )}
      {recordMode && !rec.recording && !rec.sample && rec.error && (
        <button type="button" className={cn(sessionButton, 'bg-hc-paper text-hc-ink')} onClick={() => setRecordMode(false)}>
          Retour
        </button>
      )}
      <FormError error={rec.error ?? send.error} />
    </div>
  )
}
