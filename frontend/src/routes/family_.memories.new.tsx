import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { Check, Upload, X } from 'lucide-react'
import { useState } from 'react'
import { FormError } from '@/components/field'
import { Avatar, display, FamilyShell, focusRing, glass, NoPatientYet, PageHeader, primaryButton } from '@/components/hippocampe'
import { api } from '@/lib/api'
import { useCreateMemory } from '@/hooks/memories'
import { usePatientVoiceProfiles } from '@/hooks/voice-profiles'
import { requireSpace } from '@/lib/guards'
import { cn } from '@/lib/utils'

const MAX_PHOTOS = 5
// The description is the narration's only factual source: a few sentences are needed for a 60-90 s script.
const MIN_DESCRIPTION_CHARS = 200
// First match wins: [characters typed, encouragement], highest threshold first.
const ENCOURAGEMENTS = [
  [MIN_DESCRIPTION_CHARS, 'Parfait, votre récit est assez détaillé. Ajoutez ce que vous voulez encore.'],
  [170, 'Un dernier petit effort…'],
  [120, 'Vous y êtes presque. Qu’avez-vous ressenti ?'],
  [70, 'Encore un peu de détail… Où était-ce, et quand ?'],
  [1, 'Beau début ! Qui voit-on sur les photos ?'],
  [0, 'Racontez-nous ce moment, avec vos mots.'],
] as const

export const Route = createFileRoute('/family_/memories/new')({
  beforeLoad: ({ context }) => requireSpace(context.queryClient, '/family'),
  component: NewMemoryPage,
})

function NewMemoryPage() {
  return (
    <FamilyShell active="/family/memories/new">
      {(patient) =>
        patient ? (
          <>
            <PageHeader title="Un nouveau souvenir" lead="Choisissez les photos, racontez leur histoire et sélectionnez la voix de narration." />
            <NewMemoryForm key={patient.id} patientId={patient.id} patientName={patient.display_name} />
          </>
        ) : (
          <NoPatientYet />
        )
      }
    </FamilyShell>
  )
}

const field = cn('w-full rounded-hc-card border border-hc-glass-edge bg-hc-paper/80 p-4 text-hc-body', focusRing)

function NewMemoryForm({ patientId, patientName }: { patientId: string; patientName: string }) {
  const navigate = useNavigate()
  const { data: voices } = usePatientVoiceProfiles(patientId)
  const create = useCreateMemory(patientId)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [voiceId, setVoiceId] = useState<string | null>(null)
  const [photos, setPhotos] = useState<{ file: File; url: string }[]>([])

  const descriptionChars = description.trim().length
  const descriptionProgress = Math.min(100, (descriptionChars / MIN_DESCRIPTION_CHARS) * 100)
  const encouragement = ENCOURAGEMENTS.find(([min]) => descriptionChars >= min)![1]
  const voice = voiceId ?? voices?.[0]?.id ?? null
  const ready = !!title.trim() && !!voice && photos.length > 0 && descriptionChars >= MIN_DESCRIPTION_CHARS

  function addPhotos(files: FileList | null) {
    const added = Array.from(files ?? []).map((file) => ({ file, url: URL.createObjectURL(file) }))
    setPhotos((old) => [...old, ...added].slice(0, MAX_PHOTOS))
  }

  function removePhoto(index: number) {
    URL.revokeObjectURL(photos[index].url)
    setPhotos(photos.filter((_, i) => i !== index))
  }

  return (
    <form
      className="grid gap-hc-desktop-gap lg:grid-cols-[3fr_2fr]"
      onSubmit={(e) => {
        e.preventDefault()
        if (!ready || !voice) return
        create.mutate(
          { title, voice_profile_id: voice, photos: photos.map((p) => p.file), description },
          {
            // The draft is saved: start its generation right away. If that call fails, the memory stays
            // a draft and the generation page shows its own "Générer" button and error.
            onSuccess: async (m) => {
              await api(`/memories/${m.id}/generate`, { method: 'POST' }).catch(() => undefined)
              navigate({ to: '/family/memories/$memoryId', params: { memoryId: m.id } })
            },
          },
        )
      }}
    >
      <div className="grid content-start gap-hc-desktop-gap">
        <section className={cn(glass, 'p-hc-panel')}>
          <h2 className={cn(display, 'text-hc-step')}>Les photos</h2>
          <p className="mt-1 text-hc-body text-hc-muted">
            De 1 à {MAX_PHOTOS} photos. Les visages bien visibles donnent les plus beaux films.
          </p>
          <ul className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-5">
            {photos.map((p, i) => (
              <li key={p.url} className="relative">
                {/* Browsers other than Safari cannot show HEIC: the file name shows through instead. */}
                <span className="absolute inset-0 grid place-items-center overflow-hidden rounded-hc-photo bg-hc-paper/50 p-2 text-center text-hc-meta break-all text-hc-muted">
                  {p.file.name}
                </span>
                <img
                  src={p.url}
                  alt={`Photo ${i + 1}`}
                  onError={(e) => (e.currentTarget.style.visibility = 'hidden')}
                  className="relative aspect-square w-full rounded-hc-photo object-cover"
                />
                <button
                  type="button"
                  aria-label={`Retirer la photo ${i + 1}`}
                  onClick={() => removePhoto(i)}
                  className={cn('absolute top-0 right-0 grid size-hc-touch place-items-center', focusRing)}
                >
                  <span className="grid size-7 place-items-center rounded-full bg-hc-media-label text-hc-paper">
                    <X className="size-4" aria-hidden />
                  </span>
                </button>
              </li>
            ))}
            {photos.length < MAX_PHOTOS && (
              <li>
                <label className="grid aspect-square cursor-pointer place-items-center rounded-hc-photo border border-dashed border-hc-muted/40 bg-hc-paper/50 text-hc-meta text-hc-muted focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-hc-ink">
                  <span className="grid justify-items-center gap-1">
                    <Upload className="size-5" aria-hidden /> Ajouter
                  </span>
                  <input
                    type="file"
                    accept="image/*,.heic,.heif"
                    multiple
                    className="sr-only"
                    onChange={(e) => {
                      addPhotos(e.target.files)
                      e.target.value = ''
                    }}
                  />
                </label>
              </li>
            )}
          </ul>
        </section>
        <section className={cn(glass, 'grid gap-4 p-hc-panel')}>
          <h2 className={cn(display, 'text-hc-step')}>La scène</h2>
          <label className="grid gap-2 text-hc-body font-medium">
            Titre
            <input className={cn(field, 'font-normal')} placeholder="Vacances à Biarritz, été 1978" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </label>
          <label className="grid gap-2 text-hc-body font-medium">
            Votre récit
            <span className="font-normal text-hc-muted">
              Qui est sur les photos, où, quand, ce que vous avez vécu. Le film ne racontera que ce que vous écrivez.
            </span>
            <textarea
              rows={7}
              className={cn(field, 'resize-y font-normal')}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              aria-describedby="description-progress"
              required
            />
          </label>
          <div className="-mt-2 grid gap-1.5">
            <div
              role="progressbar"
              aria-label="Longueur du récit"
              aria-valuemin={0}
              aria-valuemax={MIN_DESCRIPTION_CHARS}
              aria-valuenow={Math.min(descriptionChars, MIN_DESCRIPTION_CHARS)}
              className="h-0.5 overflow-hidden rounded-full bg-hc-audio-track"
            >
              <div
                className="h-full rounded-full motion-safe:transition-[width,background-color] motion-safe:duration-200"
                style={{
                  width: `${descriptionProgress}%`,
                  backgroundColor: `color-mix(in oklch, var(--color-hc-progress-start), var(--color-hc-progress-end) ${descriptionProgress}%)`,
                }}
              />
            </div>
            <p id="description-progress" aria-live="polite" className="text-hc-meta text-hc-muted">
              {encouragement}
            </p>
          </div>
        </section>
      </div>
      <div className="grid content-start gap-hc-desktop-gap">
        <fieldset className={cn(glass, 'p-hc-panel')}>
          <legend className="sr-only">Voix de la narration</legend>
          <p aria-hidden className={cn(display, 'text-hc-step')}>
            La voix
          </p>
          {voices?.length === 0 ? (
            <p className="mt-3 text-hc-body text-hc-muted">
              Aucune voix enregistrée pour le moment.{' '}
              <Link to="/family/proches" className={cn('text-hc-ink underline underline-offset-4', focusRing)}>
                Enregistrez la vôtre
              </Link>{' '}
              avant de créer un souvenir.
            </p>
          ) : (
            <div className="mt-4 grid gap-3">
              {voices?.map((v) => (
                <label
                  key={v.id}
                  className={cn(
                    'flex min-h-hc-action cursor-pointer items-center gap-3 rounded-hc-card border px-4 py-3 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-hc-ink',
                    voice === v.id ? 'border-hc-ink bg-hc-paper' : 'border-hc-glass-edge bg-hc-paper/40',
                  )}
                >
                  <input type="radio" name="voice" value={v.id} checked={voice === v.id} onChange={() => setVoiceId(v.id)} className="sr-only" />
                  <Avatar name={v.owner_name} />
                  <span className="flex-1">
                    <span className="block text-hc-body font-medium">{v.owner_name}</span>
                    <span className="block text-hc-meta text-hc-muted">
                      {v.name}, enregistrée le {new Date(v.created_at).toLocaleDateString('fr-FR')}
                    </span>
                  </span>
                  <span
                    aria-hidden
                    className={cn('grid size-6 place-items-center rounded-full border', voice === v.id ? 'border-hc-ink bg-hc-ink text-hc-paper' : 'border-hc-muted/40')}
                  >
                    {voice === v.id && <Check className="size-4" />}
                  </span>
                </label>
              ))}
            </div>
          )}
        </fieldset>
        <section className={cn(glass, 'grid gap-4 p-hc-panel')}>
          <p className="text-hc-body text-hc-muted">
            La génération dure quelques minutes. Vous verrez un aperçu du film et des questions avant de l'envoyer à{' '}
            {patientName}.
          </p>
          <FormError error={create.error} />
          <button type="submit" disabled={!ready || create.isPending} className={cn(primaryButton, 'w-full')}>
            {create.isPending ? 'Envoi des photos…' : 'Générer le souvenir'}
          </button>
        </section>
      </div>
    </form>
  )
}
