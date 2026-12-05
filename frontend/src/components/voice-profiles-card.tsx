import { useState } from 'react'
import { FormError } from '@/components/field'
import { Avatar, display, glass, primaryButton, secondaryButton } from '@/components/hippocampe'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { formatTime, useRecorder } from '@/hooks/recorder'
import { useCreateVoiceProfile, usePatientVoiceProfiles, useVoiceConsent } from '@/hooks/voice-profiles'
import { cn } from '@/lib/utils'

const MIN_SECONDS = 60
const MAX_SECONDS = 180

export function VoiceProfilesCard({ patientId, defaultName }: { patientId: string; defaultName: string }) {
  const { data: voices } = usePatientVoiceProfiles(patientId)
  return (
    <section className={cn(glass, 'grid gap-6 p-hc-panel')}>
      <div>
        <h2 className={cn(display, 'text-hc-step')}>Voix de narration</h2>
        <p className="mt-1 text-hc-body text-hc-muted">Les voix des proches, utilisables pour raconter les souvenirs.</p>
      </div>
      {voices?.length === 0 && <p className="text-hc-body text-hc-muted">Aucune voix enregistrée pour le moment.</p>}
      {!!voices?.length && (
        <ul className="grid gap-3">
          {voices.map((v) => (
            <li key={v.id} className="flex items-center gap-3">
              <Avatar name={v.owner_name} />
              <span>
                <span className="block text-hc-body font-medium">
                  {v.name} · {v.owner_name}
                </span>
                <span className="block text-hc-meta text-hc-muted">
                  Enregistrée le {new Date(v.created_at).toLocaleDateString('fr-FR')}
                  {v.mode === 'mock' && ' · simulée'}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <CreateVoiceForm defaultName={defaultName} />
    </section>
  )
}

function CreateVoiceForm({ defaultName }: { defaultName: string }) {
  const { data: consent } = useVoiceConsent()
  const create = useCreateVoiceProfile()
  const rec = useRecorder(MAX_SECONDS)
  const [accepted, setAccepted] = useState(false)
  const [name, setName] = useState(defaultName)
  const longEnough = !!rec.sample && rec.sample.seconds >= MIN_SECONDS

  return (
    <form
      className="grid gap-4 border-t border-hc-ink/10 pt-6"
      onSubmit={(e) => {
        e.preventDefault()
        if (!rec.sample) return
        create.mutate({ name, consent: accepted, sample: rec.sample.blob }, { onSuccess: () => setAccepted(false) })
      }}
    >
      <h3 className="text-hc-lead font-medium">Enregistrer ma voix</h3>
      <p className="text-hc-body text-hc-muted">
        Lisez un texte à voix haute ou racontez un souvenir pendant 1 à 3 minutes, dans un endroit calme.
      </p>
      <div className="flex items-center gap-3">
        {rec.recording ? (
          <button type="button" className={primaryButton} onClick={rec.stop}>
            Arrêter
          </button>
        ) : (
          <button type="button" className={secondaryButton} onClick={rec.start}>
            {rec.sample ? 'Recommencer' : "Démarrer l'enregistrement"}
          </button>
        )}
        {rec.recording && (
          <span className="text-hc-body tabular-nums" aria-live="polite">
            {formatTime(rec.seconds)} / {formatTime(MAX_SECONDS)}
          </span>
        )}
      </div>
      {rec.sample && !rec.recording && (
        <>
          <audio controls src={rec.sample.url} aria-label="Réécouter l'échantillon" className="w-full" />
          {!longEnough && (
            <p className="text-hc-body text-destructive">
              Échantillon trop court ({formatTime(rec.sample.seconds)}) : enregistrez au moins 1 minute.
            </p>
          )}
        </>
      )}
      <div className="grid gap-2">
        <Label htmlFor="voice_name">Nom de la voix</Label>
        <Input id="voice_name" value={name} onChange={(e) => setName(e.target.value)} required />
      </div>
      <div className="grid gap-2 rounded-hc-card bg-hc-paper/60 p-4 text-hc-meta">
        <p>{consent?.text}</p>
        <label className="flex min-h-hc-touch items-center gap-2 text-hc-body font-medium">
          <input type="checkbox" className="size-4 accent-hc-ink" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
          J'ai lu et j'accepte ce texte
        </label>
      </div>
      <FormError error={rec.error ?? create.error} />
      {create.isSuccess && <p className="text-hc-body text-hc-muted">Votre voix est prête.</p>}
      <button
        type="submit"
        className={cn(primaryButton, 'justify-self-start')}
        disabled={!longEnough || !accepted || rec.recording || create.isPending}
      >
        {create.isPending ? 'Clonage en cours…' : 'Créer ma voix'}
      </button>
    </form>
  )
}
