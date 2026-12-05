import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { AppHeader } from '@/components/app-header'
import { Field, FormError } from '@/components/field'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useCurrentPatient, useMe } from '@/hooks/accounts'
import { useCreateMemory } from '@/hooks/memories'
import { usePatientVoiceProfiles } from '@/hooks/voice-profiles'
import { requireSpace } from '@/lib/guards'

const MAX_PHOTOS = 5

export const Route = createFileRoute('/family_/memories/new')({
  beforeLoad: ({ context }) => requireSpace(context.queryClient, '/family'),
  component: NewMemoryPage,
})

function NewMemoryPage() {
  const { data: me } = useMe()
  const { current } = useCurrentPatient(me)
  return (
    <>
      <AppHeader>
        <Link to="/family" className="text-sm text-muted-foreground hover:text-foreground">
          ← Espace famille
        </Link>
      </AppHeader>
      <div className="mx-auto grid max-w-2xl gap-6 px-6 py-10">
        {current && <NewMemoryForm patientId={current.id} patientName={current.display_name} />}
      </div>
    </>
  )
}

function NewMemoryForm({ patientId, patientName }: { patientId: string; patientName: string }) {
  const navigate = useNavigate()
  const { data: voices } = usePatientVoiceProfiles(patientId)
  const create = useCreateMemory(patientId)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [voiceId, setVoiceId] = useState<string | null>(null)
  const [photos, setPhotos] = useState<{ file: File; url: string }[]>([])

  const voice = voiceId ?? voices?.[0]?.id ?? null
  const ready = !!title.trim() && !!voice && photos.length > 0 && !!description.trim()

  function addPhotos(files: FileList | null) {
    const added = Array.from(files ?? []).map((file) => ({ file, url: URL.createObjectURL(file) }))
    setPhotos((old) => [...old, ...added].slice(0, MAX_PHOTOS))
  }

  function removePhoto(index: number) {
    URL.revokeObjectURL(photos[index].url)
    setPhotos(photos.filter((_, i) => i !== index))
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Nouveau souvenir pour {patientName}</CardTitle>
        <CardDescription>
          Quelques photos et un texte où vous racontez ce souvenir. Nous en ferons un petit film et un
          exercice.
        </CardDescription>
      </CardHeader>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!ready || !voice) return
          create.mutate(
            { title, voice_profile_id: voice, photos: photos.map((p) => p.file), description },
            { onSuccess: (m) => navigate({ to: '/family/memories/$memoryId', params: { memoryId: m.id } }) },
          )
        }}
      >
        <CardContent className="grid gap-6">
          <Field
            id="title"
            label="Titre"
            placeholder="Vacances à Biarritz, été 1978"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          <div className="grid gap-2">
            <Label>Voix de la narration</Label>
            {voices?.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Aucun profil vocal pour ce patient.{' '}
                <Link to="/family" className="underline">
                  Créez d'abord un profil vocal
                </Link>
                .
              </p>
            ) : (
              <Select
                value={voice}
                onValueChange={(id) => id && setVoiceId(id)}
                items={(voices ?? []).map((v) => ({ value: v.id, label: `${v.name} · ${v.owner_name}` }))}
              >
                <SelectTrigger aria-label="Voix de la narration" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {voices?.map((v) => (
                    <SelectItem key={v.id} value={v.id}>
                      {v.name} · {v.owner_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="photos">
              Photos ({photos.length} / {MAX_PHOTOS})
            </Label>
            {photos.length > 0 && (
              <ul className="grid grid-cols-5 gap-2">
                {photos.map((p, i) => (
                  <li key={p.url} className="relative">
                    <img src={p.url} alt={`Photo ${i + 1}`} className="aspect-square w-full rounded-md object-cover" />
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="absolute right-1 bottom-1 h-6 px-2 text-xs"
                      onClick={() => removePhoto(i)}
                      aria-label={`Retirer la photo ${i + 1}`}
                    >
                      Retirer
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {photos.length < MAX_PHOTOS && (
              <input
                id="photos"
                type="file"
                accept="image/*"
                multiple
                className="text-sm file:mr-3 file:rounded-md file:border file:bg-background file:px-3 file:py-1.5"
                onChange={(e) => {
                  addPhotos(e.target.files)
                  e.target.value = ''
                }}
              />
            )}
            <p className="text-sm text-muted-foreground">De 1 à {MAX_PHOTOS} photos.</p>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="description">Votre récit du souvenir</Label>
            <Textarea
              id="description"
              name="description"
              required
              rows={6}
              placeholder="Qui est sur les photos, où et quand c'était, ce que vous avez vécu ensemble…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <p className="text-sm text-muted-foreground">
              Le film ne racontera que ce que vous écrivez ici : les noms, les lieux, les dates et les anecdotes.
            </p>
          </div>
          <FormError error={create.error} />
        </CardContent>
        <CardFooter className="mt-6">
          <Button type="submit" disabled={!ready || create.isPending}>
            {create.isPending ? 'Envoi en cours…' : 'Enregistrer le souvenir'}
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}
