import { useEffect, useRef, useState } from 'react'
import { FormError } from '@/components/field'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useCreateVoiceProfile, usePatientVoiceProfiles, useVoiceConsent } from '@/hooks/voice-profiles'

const MIN_SECONDS = 60
const MAX_SECONDS = 180

const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/** Records a microphone sample in the browser; stops by itself after MAX_SECONDS. */
function useRecorder() {
  const recorder = useRef<MediaRecorder | null>(null)
  const [seconds, setSeconds] = useState(0)
  const [recording, setRecording] = useState(false)
  const [sample, setSample] = useState<{ blob: Blob; url: string; seconds: number } | null>(null)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    if (!recording) return
    const started = Date.now()
    const timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - started) / 1000)
      setSeconds(elapsed)
      if (elapsed >= MAX_SECONDS) recorder.current?.stop()
    }, 250)
    return () => clearInterval(timer)
  }, [recording])

  useEffect(() => () => recorder.current?.stream.getTracks().forEach((t) => t.stop()), [])

  async function start() {
    setError(null)
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      setError(new Error("Impossible d'accéder au micro : autorisez-le dans votre navigateur"))
      return
    }
    const chunks: Blob[] = []
    const rec = new MediaRecorder(stream)
    rec.ondataavailable = (e) => chunks.push(e.data)
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop())
      const blob = new Blob(chunks, { type: rec.mimeType })
      setSample((old) => {
        if (old) URL.revokeObjectURL(old.url)
        return { blob, url: URL.createObjectURL(blob), seconds: Math.floor((Date.now() - startedAt) / 1000) }
      })
      setRecording(false)
    }
    const startedAt = Date.now()
    rec.start()
    recorder.current = rec
    setSeconds(0)
    setRecording(true)
  }

  return { start, stop: () => recorder.current?.stop(), recording, seconds, sample, error }
}

export function VoiceProfilesCard({ patientId, defaultName }: { patientId: string; defaultName: string }) {
  const { data: voices } = usePatientVoiceProfiles(patientId)
  return (
    <Card>
      <CardHeader>
        <CardTitle>Profils vocaux</CardTitle>
        <CardDescription>Les voix des proches rattachés à ce patient, utilisables pour raconter ses souvenirs.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6">
        {voices?.length === 0 && <p className="text-sm text-muted-foreground">Aucun profil vocal pour le moment.</p>}
        {!!voices?.length && (
          <ul className="divide-y">
            {voices.map((v) => (
              <li key={v.id} className="flex justify-between py-2 text-sm">
                <span>
                  {v.name} <span className="text-muted-foreground">· {v.owner_name}</span>
                </span>
                <span className="text-muted-foreground">
                  {new Date(v.created_at).toLocaleDateString('fr-FR')}
                  {v.mode === 'mock' && ' · simulé'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
      <CreateVoiceForm defaultName={defaultName} />
    </Card>
  )
}

function CreateVoiceForm({ defaultName }: { defaultName: string }) {
  const { data: consent } = useVoiceConsent()
  const create = useCreateVoiceProfile()
  const rec = useRecorder()
  const [accepted, setAccepted] = useState(false)
  const [name, setName] = useState(defaultName)
  const longEnough = !!rec.sample && rec.sample.seconds >= MIN_SECONDS

  return (
    <form
      className="grid gap-4 border-t pt-6"
      onSubmit={(e) => {
        e.preventDefault()
        if (!rec.sample) return
        create.mutate({ name, consent: accepted, sample: rec.sample.blob }, { onSuccess: () => setAccepted(false) })
      }}
    >
      <CardContent className="grid gap-4">
        <h3 className="font-medium">Créer mon profil vocal</h3>
        <p className="text-sm text-muted-foreground">
          Lisez un texte à voix haute ou racontez un souvenir pendant 1 à 3 minutes, dans un endroit calme.
        </p>
        <div className="flex items-center gap-3">
          {rec.recording ? (
            <Button type="button" variant="destructive" onClick={rec.stop}>
              Arrêter
            </Button>
          ) : (
            <Button type="button" variant="outline" onClick={rec.start}>
              {rec.sample ? 'Recommencer' : "Démarrer l'enregistrement"}
            </Button>
          )}
          {rec.recording && (
            <span className="text-sm tabular-nums" aria-live="polite">
              {formatTime(rec.seconds)} / {formatTime(MAX_SECONDS)}
            </span>
          )}
        </div>
        {rec.sample && !rec.recording && (
          <>
            <audio controls src={rec.sample.url} aria-label="Réécouter l'échantillon" className="w-full" />
            {!longEnough && (
              <p className="text-sm text-destructive">
                Échantillon trop court ({formatTime(rec.sample.seconds)}) : enregistrez au moins 1 minute.
              </p>
            )}
          </>
        )}
        <div className="grid gap-2">
          <Label htmlFor="voice_name">Nom du profil vocal</Label>
          <Input id="voice_name" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className="grid gap-2 rounded-md border bg-muted/40 p-3 text-sm">
          <p>{consent?.text}</p>
          <label className="flex items-center gap-2 font-medium">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
            />
            J'ai lu et j'accepte ce texte
          </label>
        </div>
        <FormError error={rec.error ?? create.error} />
        {create.isSuccess && <p className="text-sm text-muted-foreground">Votre profil vocal est prêt.</p>}
      </CardContent>
      <CardFooter>
        <Button type="submit" disabled={!longEnough || !accepted || rec.recording || create.isPending}>
          {create.isPending ? 'Clonage en cours…' : 'Créer mon profil vocal'}
        </Button>
      </CardFooter>
    </form>
  )
}
