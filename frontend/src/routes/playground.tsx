import { createFileRoute, redirect } from '@tanstack/react-router'
import { AppHeader } from '@/components/app-header'
import { FormError } from '@/components/field'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { type PlaygroundRun, type PlaygroundStep, usePlaygroundSteps, useRunStep } from '@/hooks/playground'
import { supabase } from '@/lib/supabase'

// Internal tool, deliberately not linked from the navigation.
export const Route = createFileRoute('/playground')({
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession()
    if (!data.session) throw redirect({ to: '/login' })
  },
  component: PlaygroundPage,
})

function PlaygroundPage() {
  const { data: steps, error } = usePlaygroundSteps()
  return (
    <>
      <AppHeader />
      <div className="mx-auto grid max-w-3xl gap-6 px-6 py-10">
        <h1 className="text-2xl font-medium">Playground des étapes</h1>
        <FormError error={error} />
        {steps && (
          <Tabs defaultValue={Object.keys(steps)[0]}>
            <TabsList className="flex-wrap">
              {Object.keys(steps).map((name) => (
                <TabsTrigger key={name} value={name}>
                  {name}
                </TabsTrigger>
              ))}
            </TabsList>
            {Object.entries(steps).map(([name, step]) => (
              <TabsContent key={name} value={name} keepMounted>
                <StepPanel name={name} step={step} />
              </TabsContent>
            ))}
          </Tabs>
        )}
      </div>
    </>
  )
}

function StepPanel({ name, step }: { name: string; step: PlaygroundStep }) {
  const run = useRunStep(name)
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {name} <span className="text-sm font-normal text-muted-foreground">({step.mode ?? 'local'})</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-6">
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            run.mutate(new FormData(e.currentTarget))
          }}
        >
          {step.inputs.map((field) => (
            <InputField key={field} field={field} initial={step.config[field]} />
          ))}
          <Button type="submit" disabled={run.isPending} className="justify-self-start">
            {run.isPending ? 'Exécution…' : 'Exécuter'}
          </Button>
          <FormError error={run.error} />
        </form>
        {run.data && <RunResult result={run.data} />}
      </CardContent>
    </Card>
  )
}

function InputField({ field, initial }: { field: string; initial: unknown }) {
  const id = `input-${field}`
  const isFiles = field.endsWith('_paths')
  const accept = field.startsWith('photo') ? 'image/*' : field.startsWith('clip') ? 'video/*' : 'audio/*'
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{field}</Label>
      {isFiles || field.endsWith('_path') ? (
        <Input id={id} name={field} type="file" accept={accept} multiple={isFiles} required />
      ) : ['prompt', 'script', 'transcription'].includes(field) ? (
        <Textarea
          id={id}
          name={field}
          defaultValue={typeof initial === 'string' ? initial : ''}
          rows={field === 'prompt' ? 12 : 5}
          className="font-mono text-xs"
          required
        />
      ) : (
        <Input id={id} name={field} defaultValue={initial == null ? '' : String(initial)} required />
      )}
    </div>
  )
}

function RunResult({ result }: { result: PlaygroundRun }) {
  return (
    <div className="grid gap-3 border-t pt-4">
      <p className="text-sm text-muted-foreground">
        {(result.duration_ms / 1000).toFixed(1)} s · {result.mode ?? 'local'}
      </p>
      {result.error && (
        <pre role="alert" className="whitespace-pre-wrap text-sm text-destructive">
          {result.error}
        </pre>
      )}
      {Object.entries(result.output ?? {}).map(([key, value]) => (
        <div key={key} className="grid gap-1">
          <span className="text-sm font-medium">{key}</span>
          {result.urls[key] ? (
            key === 'audio_path' ? (
              <audio controls src={result.urls[key]} />
            ) : (
              <video controls src={result.urls[key]} className="w-full rounded-md" />
            )
          ) : (
            <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-3 text-xs">
              {typeof value === 'string' ? value : JSON.stringify(value, null, 2)}
            </pre>
          )}
        </div>
      ))}
    </div>
  )
}
