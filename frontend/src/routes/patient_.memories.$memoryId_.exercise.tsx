import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useRef, useState } from 'react'
import { FormError } from '@/components/field'
import { Button } from '@/components/ui/button'
import { useMemory } from '@/hooks/memories'
import { type AnswerResult, type SessionStarted, useAnswer, useQuitSession, useStartSession } from '@/hooks/sessions'
import { requireSpace } from '@/lib/guards'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/patient_/memories/$memoryId_/exercise')({
  beforeLoad: ({ context }) => requireSpace(context.queryClient, '/patient'),
  component: ExercisePage,
})

const big = 'h-16 px-6 text-xl'

function encouragement(score: number, total: number) {
  if (score === total) return 'Bravo, vous avez tout retrouvé !'
  if (score * 2 >= total) return 'Très bien, vous vous souvenez de beaucoup de choses.'
  return 'Merci pour ce beau moment passé avec ce souvenir.'
}

/** One question at a time, four large options, kind feedback after each answer, and "Quitter" always at hand. */
function ExercisePage() {
  const { memoryId } = Route.useParams()
  const navigate = useNavigate()
  const { data: memory } = useMemory(memoryId)
  const start = useStartSession(memoryId)
  const answer = useAnswer()
  const quit = useQuitSession()
  const [session, setSession] = useState<SessionStarted | null>(null)
  const [index, setIndex] = useState(0)
  const [result, setResult] = useState<(AnswerResult & { chosen: string }) | null>(null)
  const [done, setDone] = useState(false)
  const shownAt = useRef(0) // when the current question appeared: the response time is measured here

  const question = session?.exercise.questions[index]
  const current = result?.session ?? session
  const inProgress = current?.status === 'in_progress'

  const begin = () =>
    start.mutate(undefined, {
      onSuccess: (s) => {
        setSession(s)
        setIndex(0)
        setResult(null)
        setDone(false)
        shownAt.current = performance.now()
      },
    })

  const choose = (optionId: string) => {
    if (!session || !question || result || answer.isPending) return
    const response_ms = Math.round(performance.now() - shownAt.current)
    answer.mutate(
      { sessionId: session.id, question_id: question.id, option_id: optionId, response_ms },
      { onSuccess: (r) => setResult({ ...r, chosen: optionId }) },
    )
  }

  const next = () => {
    if (result?.session.status === 'completed') return setDone(true)
    setIndex((i) => i + 1)
    setResult(null)
    shownAt.current = performance.now()
  }

  const leave = () => {
    if (session && inProgress) quit.mutate(session.id, { onSettled: () => navigate({ to: '/patient' }) })
    else navigate({ to: '/patient' })
  }

  return (
    <div className="mx-auto flex min-h-svh max-w-3xl flex-col gap-8 px-6 py-8">
      <div className="flex items-center gap-4">
        <h1 className="flex-1 truncate text-2xl font-medium">{memory?.title}</h1>
        <Button variant="outline" className={big} onClick={leave} disabled={quit.isPending}>
          Quitter
        </Button>
      </div>

      {!session && (
        <div className="grid gap-6">
          <p className="text-3xl">Quelques questions sur ce souvenir, à votre rythme.</p>
          <Button className={cn(big, 'justify-self-start')} onClick={begin} disabled={start.isPending}>
            Commencer
          </Button>
          <FormError error={start.error} />
        </div>
      )}

      {session && question && !done && (
        <div className="grid gap-6">
          <p className="text-lg text-muted-foreground">
            Question {index + 1} sur {session.question_count}
          </p>
          <h2 className="text-3xl font-medium">{question.prompt}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {question.options.map((o) => {
              const isRight = result?.answer_id === o.id
              const isWrongChoice = result && result.chosen === o.id && !isRight
              return (
                <Button
                  key={o.id}
                  variant="outline"
                  aria-disabled={!!result}
                  onClick={() => choose(o.id)}
                  className={cn(
                    'h-auto min-h-24 justify-start p-6 text-left text-2xl whitespace-normal',
                    isRight && 'border-primary bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground',
                    isWrongChoice && 'border-muted-foreground/40 text-muted-foreground',
                    result && !isRight && !isWrongChoice && 'opacity-50',
                  )}
                >
                  {o.text}
                </Button>
              )
            })}
          </div>
          <div aria-live="polite" className="text-2xl">
            {result &&
              (result.correct
                ? "Bravo, c'est la bonne réponse !"
                : `Ce n'est pas grave. La bonne réponse était : « ${question.options.find((o) => o.id === result.answer_id)?.text} ».`)}
          </div>
          {result && (
            <Button className={cn(big, 'justify-self-start')} onClick={next}>
              {result.session.status === 'completed' ? "Terminer l'exercice" : 'Question suivante'}
            </Button>
          )}
          <FormError error={answer.error} />
        </div>
      )}

      {done && current?.score != null && (
        <div className="grid gap-6">
          <p className="text-4xl font-medium">{encouragement(current.score, current.question_count)}</p>
          <p className="text-2xl text-muted-foreground">
            Vous avez trouvé {current.score} {current.score > 1 ? 'réponses' : 'réponse'} sur {current.question_count}.
          </p>
          <div className="flex flex-wrap gap-4">
            <Button className={big} onClick={begin} disabled={start.isPending}>
              Refaire l'exercice
            </Button>
            <Button
              variant="secondary"
              className={big}
              nativeButton={false}
              render={<Link to="/patient/memories/$memoryId" params={{ memoryId }} />}
            >
              Revoir le film
            </Button>
          </div>
          <FormError error={start.error} />
        </div>
      )}
    </div>
  )
}
