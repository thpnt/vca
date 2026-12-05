import { createFileRoute, Link } from '@tanstack/react-router'
import { AppHeader } from '@/components/app-header'
import { FormError } from '@/components/field'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { type MemoryDetail, useMemory, usePublish } from '@/hooks/memories'
import { requireSpace } from '@/lib/guards'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/family_/memories/$memoryId_/preview')({
  beforeLoad: ({ context }) => requireSpace(context.queryClient, '/family'),
  component: PreviewPage,
})

function statusText(m: MemoryDetail) {
  if (m.status === 'published' && m.published_at)
    return `Publié le ${new Date(m.published_at).toLocaleDateString('fr-FR')}. Il ne peut plus être modifié.`
  if (m.status === 'ready') return "Vérifiez le film et l'exercice avant de publier. La publication est définitive."
  return "Ce souvenir n'est pas encore prêt."
}

function PreviewPage() {
  const { memoryId } = Route.useParams()
  const { data: memory } = useMemory(memoryId)
  const publish = usePublish(memoryId)

  return (
    <>
      <AppHeader>
        <Link to="/family" className="text-sm text-muted-foreground hover:text-foreground">
          ← Espace famille
        </Link>
      </AppHeader>
      {memory && (
        <div className="mx-auto grid max-w-2xl gap-6 px-6 py-10">
          <Card>
            <CardHeader>
              <CardTitle>{memory.title}</CardTitle>
              <CardDescription aria-live="polite">{statusText(memory)}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
              {memory.film_url && (
                <video src={memory.film_url} controls className="dark w-full rounded-md bg-background" aria-label="Film du souvenir" />
              )}
              <FormError error={publish.error} />
            </CardContent>
            {memory.status === 'ready' && (
              <CardFooter>
                <Button onClick={() => publish.mutate()} disabled={publish.isPending}>
                  Publier
                </Button>
              </CardFooter>
            )}
          </Card>

          {memory.script && (
            <Card>
              <CardHeader>
                <CardTitle>Script</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-line text-sm">{memory.script}</p>
              </CardContent>
            </Card>
          )}

          {memory.exercise && (
            <Card>
              <CardHeader>
                <CardTitle>Exercice</CardTitle>
                <CardDescription>La bonne réponse de chaque question est en gras.</CardDescription>
              </CardHeader>
              <CardContent>
                <ol className="grid list-decimal gap-4 pl-5 text-sm">
                  {memory.exercise.questions.map((q) => (
                    <li key={q.id}>
                      <p>{q.prompt}</p>
                      <ul className="mt-1 grid gap-1">
                        {q.options.map((o) => (
                          <li key={o.id} className={cn(o.id === q.answer_id ? 'font-medium' : 'text-muted-foreground')}>
                            {o.text}
                            {o.id === q.answer_id && <span className="sr-only"> (bonne réponse)</span>}
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </>
  )
}
