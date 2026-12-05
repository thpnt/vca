import { createFileRoute, Link } from '@tanstack/react-router'
import { AppHeader } from '@/components/app-header'
import { FormError } from '@/components/field'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { type MemoryStatus, type Step, type StepStatus, useGenerate, useGeneration, useMemory } from '@/hooks/memories'
import { requireSpace } from '@/lib/guards'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/family_/memories/$memoryId')({
  beforeLoad: ({ context }) => requireSpace(context.queryClient, '/family'),
  component: GenerationPage,
})

const STEP_LABELS: Record<string, string> = {
  transcription: 'Transcription du message',
  narration: 'Écriture du script',
  animation: 'Animation de la photo',
  tts: 'Lecture du script avec la voix choisie',
  ambience: 'Ambiance sonore',
  exercise: "Création de l'exercice",
  assembly: 'Assemblage du film',
}

const STEP_STATUS: Record<StepStatus, { label: string; className: string }> = {
  pending: { label: 'En attente', className: 'text-muted-foreground' },
  running: { label: 'En cours…', className: 'text-foreground' },
  succeeded: { label: 'Terminé', className: 'text-foreground' },
  failed: { label: 'Échec', className: 'text-destructive' },
}

const MEMORY_STATUS: Record<MemoryStatus, string> = {
  draft: 'Prêt à générer',
  generating: 'Génération en cours. Vous pouvez fermer cette page, elle continue sans vous.',
  ready: 'Le souvenir est prêt.',
  published: 'Le souvenir est publié.',
  failed: 'La génération a échoué. Vous pouvez la relancer : les étapes réussies sont conservées.',
}

const stepLabel = (s: Step) => (s.step === 'animation' ? `${STEP_LABELS.animation} ${s.item_index + 1}` : STEP_LABELS[s.step])

function GenerationPage() {
  const { memoryId } = Route.useParams()
  const { data: memory } = useMemory(memoryId)
  const { data: generation } = useGeneration(memoryId)
  const generate = useGenerate(memoryId)
  const status = generation?.status
  const canGenerate = status === 'draft' || status === 'failed'

  return (
    <>
      <AppHeader>
        <Link to="/family" className="text-sm text-muted-foreground hover:text-foreground">
          ← Espace famille
        </Link>
      </AppHeader>
      <div className="mx-auto grid max-w-2xl gap-6 px-6 py-10">
        <Card>
          <CardHeader>
            <CardTitle>{memory?.title ?? 'Souvenir'}</CardTitle>
            <CardDescription aria-live="polite">{status && MEMORY_STATUS[status]}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            {!!generation?.steps.length && (
              <ul className="divide-y" aria-label="Étapes de la génération">
                {generation.steps.map((s) => (
                  <li key={`${s.step}-${s.item_index}`} className="grid gap-1 py-2 text-sm">
                    <div className="flex justify-between gap-4">
                      <span>{stepLabel(s)}</span>
                      <span className={cn('tabular-nums', STEP_STATUS[s.status].className)}>
                        {STEP_STATUS[s.status].label}
                        {s.mode === 'mock' && <span className="text-muted-foreground"> · simulé</span>}
                      </span>
                    </div>
                    {s.error && <p className="text-destructive">{s.error}</p>}
                  </li>
                ))}
              </ul>
            )}
            <FormError error={generate.error} />
          </CardContent>
          {canGenerate && (
            <CardFooter>
              <Button onClick={() => generate.mutate()} disabled={generate.isPending}>
                Générer
              </Button>
            </CardFooter>
          )}
          {(status === 'ready' || status === 'published') && (
            <CardFooter>
              <Button nativeButton={false} render={<Link to="/family/memories/$memoryId/preview" params={{ memoryId }} />}>
                Prévisualiser
              </Button>
            </CardFooter>
          )}
        </Card>
      </div>
    </>
  )
}
