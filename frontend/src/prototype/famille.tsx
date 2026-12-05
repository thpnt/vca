// PROTOTYPE, jetable : écrans de l'espace famille (bureau, 1440 × 900) pour /prototype/ecrans.
import { ChartColumn, Check, House, Images, LoaderCircle, Play, Plus, Upload, Users, X } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import { BIBLIOTHEQUE, cn, ETAPES, type Go, PATIENT, PROCHE, SOUVENIR, SUIVI, photo } from './donnees'

export const verre = 'rounded-hc-card border border-hc-glass-edge bg-hc-glass shadow-hc-glass backdrop-blur-hc-glass'
export const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hc-ink'
const boutonPrincipal = cn(
  'inline-flex min-h-hc-action items-center justify-center gap-2 rounded-hc-pill bg-hc-ink px-6 text-hc-body font-medium text-hc-paper shadow-hc-action disabled:opacity-40',
  focus,
)
const boutonSecondaire = cn(
  'inline-flex min-h-hc-action items-center justify-center gap-2 rounded-hc-pill bg-hc-paper px-6 text-hc-body font-medium text-hc-ink',
  focus,
)
const titre = 'font-hc-display font-normal tracking-hc-display'

const NAV = [
  { ecran: 'f-accueil', label: 'Accueil', icon: House },
  { ecran: 'f-souvenirs', label: 'Souvenirs', icon: Images },
  { ecran: 'f-creer', label: 'Créer', icon: Plus },
  { ecran: 'f-suivi', label: 'Suivi', icon: ChartColumn },
  { ecran: 'f-proches', label: 'Proches et voix', icon: Users },
]

function Coquille({ go, actif, children }: { go: Go; actif: string; children: ReactNode }) {
  return (
    <div className="flex min-h-svh gap-hc-desktop-gap bg-hc-desktop p-hc-desktop-gap font-hc-ui text-hc-ink">
      <nav aria-label="Espace famille" className={cn(verre, 'sticky top-6 flex h-[calc(100svh-3rem)] w-hc-rail shrink-0 flex-col p-4')}>
        <p className={cn(titre, 'px-3 py-2 text-hc-step')}>Hippocampe.</p>
        <ul className="mt-6 grid gap-1">
          {NAV.map(({ ecran, label, icon: Icon }) => (
            <li key={ecran}>
              <button
                type="button"
                onClick={() => go(ecran)}
                aria-current={actif === ecran ? 'page' : undefined}
                className={cn(
                  'flex min-h-hc-touch w-full items-center gap-3 rounded-hc-card px-3 text-left text-hc-body',
                  actif === ecran ? 'bg-hc-nav-active font-medium' : 'text-hc-muted hover:text-hc-ink',
                  focus,
                )}
              >
                <Icon className="size-5" strokeWidth={1.5} aria-hidden />
                {label}
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-auto flex items-center gap-3 px-3 py-2">
          <Avatar nom={PROCHE.nom} couleur="bg-hc-avatar-peach" />
          <div>
            <p className="text-hc-body font-medium">{PROCHE.nom}</p>
            <p className="text-hc-meta text-hc-muted">Proche de {PATIENT.nom}</p>
          </div>
        </div>
      </nav>
      <div className="mx-auto w-full max-w-6xl py-6">{children}</div>
    </div>
  )
}

export function Avatar({ nom, couleur, taille = 'size-10' }: { nom: string; couleur: string; taille?: string }) {
  return (
    <span aria-hidden className={cn('grid shrink-0 place-items-center rounded-full font-medium text-hc-ink', couleur, taille)}>
      {nom[0]}
    </span>
  )
}

function EnTete({ surtitre, children, action }: { surtitre: string; children: ReactNode; action?: ReactNode }) {
  return (
    <header className="mb-8 flex items-end justify-between gap-6">
      <div>
        <p className="text-hc-meta text-hc-muted">{surtitre}</p>
        <h1 className={cn(titre, 'mt-1 text-hc-desktop-title')}>{children}</h1>
      </div>
      {action}
    </header>
  )
}

function Onde({ lu = 0.4 }: { lu?: number }) {
  const barres = Array.from({ length: 36 }, (_, i) => 6 + Math.round(Math.abs(Math.sin(i * 1.7)) * 18))
  return (
    <div aria-hidden className="flex h-7 flex-1 items-center gap-[3px]">
      {barres.map((h, i) => (
        <span
          key={i}
          style={{ height: h }}
          className={cn('w-[3px] rounded-full', i / barres.length < lu ? 'bg-hc-ink' : 'bg-hc-audio-track')}
        />
      ))}
    </div>
  )
}

export function Accueil({ go }: { go: Go }) {
  return (
    <Coquille go={go} actif="f-accueil">
      <EnTete
        surtitre="Jeudi 5 décembre"
        action={
          <button type="button" className={boutonPrincipal} onClick={() => go('f-creer')}>
            <Plus className="size-5" aria-hidden /> Créer un souvenir
          </button>
        }
      >
        Bonjour {PROCHE.nom}
      </EnTete>
      <p className="-mt-4 mb-8 max-w-2xl text-hc-lead text-hc-muted">
        {PATIENT.nom} a regardé « Le mariage de Paul » hier et a trouvé 2 réponses sur 3.
      </p>
      <div className="grid grid-cols-[2fr_1fr] gap-hc-desktop-gap">
        <article className={cn(verre, 'p-hc-panel')}>
          <h2 className="text-hc-meta text-hc-muted">Dernière séance · hier, 16 h 20</h2>
          <div className="mt-4 grid grid-cols-[1.2fr_1fr] gap-6">
            <img src={photo('mariage-paul', 900, 700)} alt="" className="aspect-[4/3] w-full rounded-hc-photo object-cover" />
            <div className="flex flex-col">
              <p className={cn(titre, 'text-hc-step')}>Le mariage de Paul</p>
              <p className="mt-2 text-hc-body text-hc-muted">Film regardé en entier, 3 questions, 4 min 12 s.</p>
              <ul className="mt-6 grid gap-3 text-hc-body">
                <li className="flex items-center gap-3"><Check className="size-5" aria-hidden /> Trouvée seule : l'église</li>
                <li className="flex items-center gap-3"><Check className="size-5" aria-hidden /> Trouvée seule : la robe</li>
                <li className="flex items-center gap-3 text-hc-muted"><X className="size-5" aria-hidden /> Pas ce jour-là : le mois</li>
              </ul>
              <button type="button" className={cn(boutonSecondaire, 'mt-auto self-start')} onClick={() => go('f-suivi')}>
                Voir le suivi
              </button>
            </div>
          </div>
        </article>
        <div className="grid content-start gap-hc-desktop-gap">
          <article className={cn(verre, 'p-hc-panel')}>
            <h2 className="text-hc-meta text-hc-muted">{PATIENT.nom} vous a répondu</h2>
            <div className="mt-4 flex items-center gap-3">
              <button type="button" aria-label="Écouter le message de Jeanne" className={cn('grid size-hc-touch shrink-0 place-items-center rounded-full bg-hc-ink text-hc-paper', focus)}>
                <Play className="size-4" aria-hidden />
              </button>
              <Onde />
              <span className="text-hc-meta tabular-nums text-hc-muted">0:12</span>
            </div>
          </article>
          <article className={cn(verre, 'p-hc-panel')}>
            <h2 className="text-hc-meta text-hc-muted">Prochain souvenir</h2>
            <img src={photo('biarritz-plage', 600, 360)} alt="" className="mt-4 aspect-[5/3] w-full rounded-hc-photo object-cover" />
            <p className={cn(titre, 'mt-4 text-hc-step')}>{SOUVENIR.titre}</p>
            <p className="mt-1 text-hc-body text-hc-muted">Prêt à publier</p>
            <button type="button" className={cn(boutonSecondaire, 'mt-4 w-full')} onClick={() => go('f-apercu')}>
              Voir l'aperçu
            </button>
          </article>
        </div>
      </div>
    </Coquille>
  )
}

export function Creer({ go }: { go: Go }) {
  const [photos, setPhotos] = useState(SOUVENIR.photos.map((s) => photo(s, 400, 400)))
  const [description, setDescription] = useState(SOUVENIR.description)
  const [voix, setVoix] = useState('lea')
  const pret = photos.length > 0 && description.trim().length > 0

  return (
    <Coquille go={go} actif="f-creer">
      <EnTete surtitre={`Pour ${PATIENT.nom}`}>Créer un souvenir</EnTete>
      <form
        className="grid grid-cols-[3fr_2fr] gap-hc-desktop-gap"
        onSubmit={(e) => {
          e.preventDefault()
          if (pret) go('f-generation')
        }}
      >
        <div className="grid content-start gap-hc-desktop-gap">
          <section className={cn(verre, 'p-hc-panel')}>
            <h2 className={cn(titre, 'text-hc-step')}>Les photos</h2>
            <p className="mt-1 text-hc-body text-hc-muted">De 1 à 5 photos. Les visages bien visibles donnent les plus beaux films.</p>
            <ul className="mt-4 grid grid-cols-5 gap-3">
              {photos.map((url, i) => (
                <li key={url} className="relative">
                  <img src={url} alt={`Photo ${i + 1}`} className="aspect-square w-full rounded-hc-photo object-cover" />
                  <button
                    type="button"
                    aria-label={`Retirer la photo ${i + 1}`}
                    onClick={() => setPhotos(photos.filter((_, j) => j !== i))}
                    className={cn('absolute top-1 right-1 grid size-hc-touch place-items-center', focus)}
                  >
                    <span className="grid size-7 place-items-center rounded-full bg-hc-media-label text-hc-paper">
                      <X className="size-4" aria-hidden />
                    </span>
                  </button>
                </li>
              ))}
              {photos.length < 5 && (
                <li>
                  <label className="grid aspect-square cursor-pointer place-items-center rounded-hc-photo border border-dashed border-hc-muted/40 bg-hc-paper/50 text-hc-meta text-hc-muted focus-within:outline-2 focus-within:outline-hc-ink">
                    <span className="grid justify-items-center gap-1">
                      <Upload className="size-5" aria-hidden /> Ajouter
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="sr-only"
                      onChange={(e) => {
                        const ajout = Array.from(e.target.files ?? []).map((f) => URL.createObjectURL(f))
                        setPhotos((p) => [...p, ...ajout].slice(0, 5))
                      }}
                    />
                  </label>
                </li>
              )}
            </ul>
          </section>
          <section className={cn(verre, 'p-hc-panel')}>
            <label htmlFor="description" className={cn(titre, 'text-hc-step')}>La scène</label>
            <p className="mt-1 text-hc-body text-hc-muted">
              Qui est sur les photos, où, quand, ce que vous avez vécu. Le film ne racontera que ce que vous écrivez.
            </p>
            <textarea
              id="description"
              rows={7}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={cn('mt-4 w-full resize-y rounded-hc-card border border-hc-glass-edge bg-hc-paper/80 p-4 text-hc-body', focus)}
            />
          </section>
        </div>
        <div className="grid content-start gap-hc-desktop-gap">
          <fieldset className={cn(verre, 'p-hc-panel')}>
            <legend className="sr-only">Voix de la narration</legend>
            <p className={cn(titre, 'text-hc-step')} aria-hidden>La voix</p>
            <div className="mt-4 grid gap-3">
              {[
                { id: 'lea', nom: 'Léa', detail: 'Votre voix, enregistrée le 12 nov.' },
                { id: 'paul', nom: 'Paul', detail: 'Son fils, enregistrée le 3 nov.' },
              ].map((v) => (
                <label
                  key={v.id}
                  className={cn(
                    'flex min-h-hc-action cursor-pointer items-center gap-3 rounded-hc-card border px-4 py-3 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-hc-ink',
                    voix === v.id ? 'border-hc-ink bg-hc-paper' : 'border-hc-glass-edge bg-hc-paper/40',
                  )}
                >
                  <input type="radio" name="voix" value={v.id} checked={voix === v.id} onChange={() => setVoix(v.id)} className="sr-only" />
                  <Avatar nom={v.nom} couleur={v.id === 'lea' ? 'bg-hc-avatar-peach' : 'bg-hc-avatar-sage'} />
                  <span className="flex-1">
                    <span className="block text-hc-body font-medium">{v.nom}</span>
                    <span className="block text-hc-meta text-hc-muted">{v.detail}</span>
                  </span>
                  <span className={cn('grid size-6 place-items-center rounded-full border', voix === v.id ? 'border-hc-ink bg-hc-ink text-hc-paper' : 'border-hc-muted/40')}>
                    {voix === v.id && <Check className="size-4" aria-hidden />}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <section className={cn(verre, 'p-hc-panel')}>
            <p className="text-hc-body text-hc-muted">
              La génération dure quelques minutes. Vous verrez un aperçu du film et des 3 questions avant de l'envoyer à {PATIENT.nom}.
            </p>
            <button type="submit" disabled={!pret} className={cn(boutonPrincipal, 'mt-4 w-full')}>
              Générer le souvenir
            </button>
          </section>
        </div>
      </form>
    </Coquille>
  )
}

export function Generation({ go }: { go: Go }) {
  const [faites, setFaites] = useState(0)
  useEffect(() => {
    if (faites > ETAPES.length) return
    const t = setTimeout(() => (faites === ETAPES.length ? go('f-apercu') : setFaites(faites + 1)), faites === ETAPES.length ? 900 : 1100)
    return () => clearTimeout(t)
  }, [faites, go])

  return (
    <Coquille go={go} actif="f-creer">
      <EnTete surtitre={SOUVENIR.titre}>Votre souvenir prend forme</EnTete>
      <div className="grid grid-cols-[3fr_2fr] gap-hc-desktop-gap">
        <div className={cn(verre, 'relative overflow-hidden p-hc-panel')}>
          <img src={photo(SOUVENIR.photos[0])} alt="" className="aspect-[3/2] w-full animate-pulse rounded-hc-photo object-cover motion-reduce:animate-none" />
          <p className="mt-4 text-hc-body text-hc-muted">
            Vous pouvez fermer cette page, la génération continue sans vous. Nous vous préviendrons quand l'aperçu sera prêt.
          </p>
        </div>
        <section className={cn(verre, 'p-hc-panel')} aria-live="polite">
          <h2 className="text-hc-meta text-hc-muted">
            Étape {Math.min(faites + 1, ETAPES.length)} sur {ETAPES.length}
          </h2>
          <ol className="mt-4 grid gap-3">
            {ETAPES.map((etape, i) => (
              <li key={etape} className={cn('flex min-h-hc-touch items-center gap-3 text-hc-body', i > faites && 'text-hc-muted')}>
                <span className="grid size-7 shrink-0 place-items-center rounded-full border border-hc-ink/20">
                  {i < faites ? (
                    <Check className="size-4" aria-hidden />
                  ) : i === faites ? (
                    <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />
                  ) : null}
                </span>
                <span className={cn(i === faites && 'font-medium')}>{etape}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </Coquille>
  )
}

export function Apercu({ go }: { go: Go }) {
  return (
    <Coquille go={go} actif="f-creer">
      <EnTete
        surtitre="Aperçu, visible par vous seul"
        action={
          <div className="flex gap-3">
            <button type="button" className={boutonSecondaire} onClick={() => go('f-creer')}>Modifier et régénérer</button>
            <button type="button" className={boutonPrincipal} onClick={() => go('f-souvenirs')}>Envoyer à {PATIENT.nom}</button>
          </div>
        }
      >
        {SOUVENIR.titre}
      </EnTete>
      <div className="grid grid-cols-[3fr_2fr] gap-hc-desktop-gap">
        <div className="grid content-start gap-hc-desktop-gap">
          <figure className="relative overflow-hidden rounded-hc-photo">
            <img src={photo(SOUVENIR.photos[0])} alt="Première image du film" className="aspect-video w-full object-cover" />
            <button type="button" aria-label="Lire le film" className={cn('absolute inset-0 m-auto grid size-20 place-items-center rounded-full bg-hc-paper/85 text-hc-ink', focus)}>
              <Play className="size-8" aria-hidden />
            </button>
            <figcaption className="absolute inset-x-0 bottom-0 bg-hc-caption px-6 pt-12 pb-5 text-center text-hc-lead text-hc-paper">
              {SOUVENIR.narration[0]}
            </figcaption>
          </figure>
          <section className={cn(verre, 'p-hc-panel')}>
            <h2 className={cn(titre, 'text-hc-step')}>Le script lu par Léa</h2>
            <p className="mt-3 text-hc-body">{SOUVENIR.narration.join(' ')}</p>
          </section>
        </div>
        <section className={cn(verre, 'p-hc-panel')}>
          <h2 className={cn(titre, 'text-hc-step')}>Les 3 questions</h2>
          <ol className="mt-4 grid gap-6">
            {SOUVENIR.questions.map((q, i) => (
              <li key={q.texte}>
                <p className="text-hc-body font-medium">{i + 1}. {q.texte}</p>
                <ul className="mt-2 grid grid-cols-2 gap-2 text-hc-body">
                  {q.choix.map((c, j) => (
                    <li key={c} className={cn('flex items-center gap-2 rounded-hc-card px-3 py-2', j === q.bonne ? 'bg-hc-paper font-medium' : 'text-hc-muted')}>
                      {j === q.bonne && <Check className="size-4" aria-label="Bonne réponse" />}
                      {c}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </Coquille>
  )
}

export function Souvenirs({ go }: { go: Go }) {
  return (
    <Coquille go={go} actif="f-souvenirs">
      <EnTete
        surtitre={`${BIBLIOTHEQUE.length} souvenirs pour ${PATIENT.nom}`}
        action={<button type="button" className={boutonPrincipal} onClick={() => go('f-creer')}><Plus className="size-5" aria-hidden /> Créer un souvenir</button>}
      >
        Souvenirs
      </EnTete>
      <ul className="grid grid-cols-3 gap-hc-desktop-gap">
        {BIBLIOTHEQUE.map((s) => (
          <li key={s.titre} className={cn(verre, 'p-4')}>
            <img src={photo(s.seed, 600, 400)} alt="" className="aspect-[3/2] w-full rounded-hc-photo object-cover" />
            <p className={cn(titre, 'mt-3 text-hc-step')}>{s.titre}</p>
            <p className="mt-1 flex items-center justify-between text-hc-meta text-hc-muted">
              {s.statut}
              {s.statut === 'Prêt à publier' && (
                <button type="button" className={cn('min-h-hc-touch font-medium text-hc-ink underline underline-offset-4', focus)} onClick={() => go('f-apercu')}>
                  Voir l'aperçu
                </button>
              )}
              {s.statut === 'Échec' && <span className="font-medium text-hc-ink">Relancer</span>}
            </p>
          </li>
        ))}
      </ul>
    </Coquille>
  )
}

export function Suivi({ go }: { go: Go }) {
  const max = Math.max(...SUIVI.map((s) => s.seule + s.indice + s.manquee))
  const series = [
    { cle: 'seule', label: 'Seule', couleur: 'bg-hc-chart-alone' },
    { cle: 'indice', label: 'Avec un indice', couleur: 'bg-hc-chart-hint' },
    { cle: 'manquee', label: 'Pas ce jour-là', couleur: 'bg-hc-chart-missed' },
  ] as const
  return (
    <Coquille go={go} actif="f-suivi">
      <EnTete surtitre="5 dernières semaines">Suivi de {PATIENT.nom}</EnTete>
      <div className="grid grid-cols-[2fr_1fr] gap-hc-desktop-gap">
        <section className={cn(verre, 'p-hc-panel')}>
          <h2 className="text-hc-meta text-hc-muted">Questions par semaine</h2>
          <div className="mt-6 flex h-64 items-end gap-6" role="img" aria-label="Réponses par semaine, voir le tableau">
            {SUIVI.map((s) => (
              <div key={s.semaine} className="flex flex-1 flex-col items-center gap-2">
                <div className="flex w-full flex-col-reverse overflow-hidden rounded-t-md" style={{ height: `${((s.seule + s.indice + s.manquee) / max) * 220}px` }}>
                  {series.map((serie) => (
                    <span key={serie.cle} className={serie.couleur} style={{ flex: s[serie.cle] }} />
                  ))}
                </div>
                <span className="text-hc-meta text-hc-muted">{s.semaine}</span>
              </div>
            ))}
          </div>
          <ul className="mt-6 flex gap-6 text-hc-meta">
            {series.map((s) => (
              <li key={s.cle} className="flex items-center gap-2"><span className={cn('size-3 rounded-sm', s.couleur)} />{s.label}</li>
            ))}
          </ul>
        </section>
        <section className={cn(verre, 'p-hc-panel')}>
          <h2 className="text-hc-meta text-hc-muted">Dernières séances</h2>
          <ul className="mt-4 grid gap-4 text-hc-body">
            {['Le mariage de Paul · 2 sur 3', 'Noël rue des Lilas · 3 sur 3', 'Le mariage de Paul · 1 sur 3, arrêtée'].map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
          <p role="note" className="mt-6 text-hc-meta text-hc-muted">
            Ces indicateurs décrivent l'utilisation des exercices. Ils ne mesurent pas l'évolution de la maladie et ne remplacent pas un avis médical.
          </p>
        </section>
      </div>
    </Coquille>
  )
}

export function Proches({ go }: { go: Go }) {
  return (
    <Coquille go={go} actif="f-proches">
      <EnTete surtitre={`Autour de ${PATIENT.nom}`}>Proches et voix</EnTete>
      <div className="grid grid-cols-2 gap-hc-desktop-gap">
        <section className={cn(verre, 'p-hc-panel')}>
          <h2 className={cn(titre, 'text-hc-step')}>Proches</h2>
          <ul className="mt-4 grid gap-3">
            {[
              { nom: 'Léa', role: 'Fille, vous', c: 'bg-hc-avatar-peach' },
              { nom: 'Paul', role: 'Fils', c: 'bg-hc-avatar-sage' },
              { nom: 'Jeanne', role: 'Compte de la tablette', c: 'bg-hc-avatar-sage' },
            ].map((p) => (
              <li key={p.nom} className="flex items-center gap-3">
                <Avatar nom={p.nom} couleur={p.c} />
                <span className="text-hc-body font-medium">{p.nom}</span>
                <span className="text-hc-meta text-hc-muted">{p.role}</span>
              </li>
            ))}
          </ul>
          <button type="button" className={cn(boutonSecondaire, 'mt-6')}>Inviter un proche</button>
        </section>
        <section className={cn(verre, 'p-hc-panel')}>
          <h2 className={cn(titre, 'text-hc-step')}>Voix de narration</h2>
          <ul className="mt-4 grid gap-4">
            {['Léa · enregistrée le 12 nov.', 'Paul · enregistrée le 3 nov.'].map((v) => (
              <li key={v} className="flex items-center gap-3">
                <button type="button" aria-label={`Écouter ${v}`} className={cn('grid size-hc-touch shrink-0 place-items-center rounded-full bg-hc-ink text-hc-paper', focus)}>
                  <Play className="size-4" aria-hidden />
                </button>
                <span className="text-hc-body">{v}</span>
              </li>
            ))}
          </ul>
          <button type="button" className={cn(boutonPrincipal, 'mt-6')}>Enregistrer ma voix</button>
        </section>
      </div>
    </Coquille>
  )
}
