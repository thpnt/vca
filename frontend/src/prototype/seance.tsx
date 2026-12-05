// PROTOTYPE, jetable : écrans de la séance du patient (tablette paysage, 1180 × 820) pour /prototype/ecrans.
import { Check, Heart } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import { cn, type Go, PATIENT, PROCHE, SOUVENIR, photo } from './donnees'
import { Avatar, focus } from './famille'

const titre = 'font-hc-display font-normal tracking-hc-display'
const action = cn(
  'inline-flex min-h-hc-session-action items-center justify-center gap-3 rounded-hc-pill px-12 text-hc-session-body font-medium',
  focus,
)
const doux = 'ease-[cubic-bezier(0.23,1,0.32,1)]'
const entree = 'animate-in fade-in slide-in-from-bottom-12 fill-mode-backwards duration-500 motion-reduce:animate-none'

export function Tablette({ children }: { children: ReactNode }) {
  const [echelle, setEchelle] = useState(1)
  useEffect(() => {
    const ajuster = () => setEchelle(Math.min((innerWidth - 48) / 1208, (innerHeight - 120) / 848, 1))
    ajuster()
    addEventListener('resize', ajuster)
    return () => removeEventListener('resize', ajuster)
  }, [])
  return (
    <div className="grid min-h-svh place-items-center bg-neutral-300 pt-6 pb-24">
      <div style={{ width: 1208 * echelle, height: 848 * echelle }}>
        <div style={{ transform: `scale(${echelle})` }} className="h-[848px] w-[1208px] origin-top-left rounded-[2.5rem] bg-neutral-900 p-[14px] shadow-2xl">
          <div className="relative h-[820px] w-[1180px] overflow-hidden rounded-[1.6rem] bg-hc-session font-hc-ui text-hc-ink">{children}</div>
        </div>
      </div>
    </div>
  )
}

function Anneaux({ children }: { children: ReactNode }) {
  return (
    <div className="grid place-items-center rounded-full border border-hc-ink/10 p-6">
      <div className="grid place-items-center rounded-full border border-hc-ink/15 p-6">{children}</div>
    </div>
  )
}

export function Repos() {
  return (
    <div className="grid h-full grid-cols-[1fr_1fr] items-center gap-12 px-20">
      <div>
        <p className="text-hc-session-body text-hc-muted">Jeudi 5 décembre</p>
        <h1 className={cn(titre, 'mt-2 text-hc-greeting')}>Bonjour {PATIENT.nom}</h1>
        <p className="mt-6 text-hc-session-body text-hc-muted">{PROCHE.nom} pense à vous.</p>
      </div>
      <figure className="relative rotate-2 rounded-hc-photo bg-hc-paper p-3 pb-14 shadow-hc-action">
        <img src={photo('mariage-paul', 900, 700)} alt="" className="aspect-[4/3] w-full rounded-sm object-cover" />
        <figcaption className={cn(titre, 'absolute inset-x-0 bottom-3 text-center text-hc-step')}>Le mariage de Paul</figcaption>
      </figure>
    </div>
  )
}

export function Recu({ go }: { go: Go }) {
  return (
    <div className="grid h-full content-center justify-items-center gap-8 text-center">
      <Anneaux>
        <Avatar nom={PROCHE.nom} couleur="bg-hc-avatar-peach" taille="size-40 text-6xl" />
      </Anneaux>
      <div>
        <h1 className={cn(titre, 'text-hc-question')}>{PROCHE.nom} vous a envoyé un souvenir</h1>
        <p className="mt-3 text-hc-session-body text-hc-muted">{SOUVENIR.titre}</p>
      </div>
      <button type="button" className={cn(action, 'bg-hc-ink text-hc-paper shadow-hc-action')} onClick={() => go('s-lecture')}>
        Regarder
      </button>
    </div>
  )
}

const DUREE_LIGNE = 3400

export function Lecture({ go }: { go: Go }) {
  const [ligne, setLigne] = useState(0)
  useEffect(() => {
    const t = setTimeout(() => (ligne === SOUVENIR.narration.length - 1 ? go('s-question') : setLigne(ligne + 1)), DUREE_LIGNE)
    return () => clearTimeout(t)
  }, [ligne, go])
  const image = Math.min(ligne, SOUVENIR.photos.length - 1)

  return (
    <div className="relative h-full bg-hc-ink">
      <style>{'@keyframes hc-ken-burns { from { transform: scale(1) } to { transform: scale(1.08) } }'}</style>
      {/* shortcut: photo + zoom lent simulent le film animé ; brancher la vidéo du film à la place. */}
      <img
        key={image}
        src={photo(SOUVENIR.photos[image], 1400, 960)}
        alt=""
        className="absolute inset-0 size-full animate-[hc-ken-burns_7s_ease-out_forwards] object-cover duration-700 animate-in fade-in motion-reduce:animate-none"
      />
      <p className="absolute top-6 left-6 flex items-center gap-3 rounded-hc-pill bg-hc-media-label py-2 pr-5 pl-2 text-hc-lead text-hc-paper">
        <Avatar nom={PROCHE.nom} couleur="bg-hc-avatar-peach" /> {PROCHE.nom} raconte
      </p>
      <div className="absolute inset-x-0 bottom-0 bg-hc-caption px-24 pt-32 pb-12 text-center" aria-live="polite">
        <p key={ligne} className="text-hc-session-body text-hc-paper duration-500 animate-in fade-in motion-reduce:animate-none">
          {SOUVENIR.narration[ligne]}
        </p>
        <div className="mx-auto mt-6 flex max-w-md gap-2" aria-hidden>
          {SOUVENIR.narration.map((l, i) => (
            <span key={l} className={cn('h-1 flex-1 rounded-full', i <= ligne ? 'bg-hc-paper' : 'bg-hc-paper/30')} />
          ))}
        </div>
      </div>
    </div>
  )
}

export function Questions({ go }: { go: Go }) {
  const [n, setN] = useState(0)
  const [choisi, setChoisi] = useState<number | null>(null)
  const [entre, setEntre] = useState(false)
  useEffect(() => {
    const f = requestAnimationFrame(() => setEntre(true))
    return () => cancelAnimationFrame(f)
  }, [])
  const q = SOUVENIR.questions[n]
  const derniere = n === SOUVENIR.questions.length - 1

  return (
    <div className={'flex h-full flex-col'}>
      {/* La photo du film reste à l'écran et remonte en bandeau ; la question et les 4 choix montent en dessous. */}
      <div
        className={cn(
          'shrink-0 transition-all duration-700 motion-reduce:transition-none',
          doux,
          entre ? 'h-[250px] px-8 pt-8' : 'h-[820px]',
        )}
      >
        <img
          src={photo(SOUVENIR.photos[0], 1400, 960)}
          alt={SOUVENIR.titre}
          className={cn('size-full object-cover transition-[border-radius] duration-700', entre ? 'rounded-hc-photo' : 'rounded-none')}
        />
      </div>
      {entre && (
        <div key={n} className={'flex flex-1 flex-col px-8 pt-6 pb-8'}>
          <p className={cn(entree, 'flex items-center gap-3 text-hc-lead text-hc-muted')} style={{ animationDelay: '350ms' }}>
            Question {n + 1} sur {SOUVENIR.questions.length}
          </p>
          <h1 className={cn(entree, titre, 'mt-2 text-hc-question')} style={{ animationDelay: '400ms' }}>
            {q.texte}
          </h1>
          <ul className={'mt-6 grid grid-cols-2 gap-4'}>
            {q.choix.map((c, i) => {
              const bonne = choisi !== null && i === q.bonne
              const rate = choisi === i && i !== q.bonne
              return (
                <li key={c} className={entree} style={{ animationDelay: `${480 + i * 60}ms` }}>
                  <button
                    type="button"
                    disabled={choisi !== null}
                    onClick={() => setChoisi(i)}
                    className={cn(
                      'flex min-h-hc-session-action w-full items-center gap-4 rounded-hc-card border px-6 text-left text-hc-session-body transition-[background-color,color,opacity,transform] duration-300 active:scale-[0.98]',
                      focus,
                      bonne
                        ? 'border-hc-ink bg-hc-ink text-hc-paper'
                        : rate
                          ? 'border-hc-muted/40 bg-hc-paper text-hc-muted'
                          : choisi !== null
                            ? 'border-hc-glass-edge bg-hc-paper/50 opacity-50'
                            : 'border-hc-glass-edge bg-hc-paper/85 shadow-hc-glass',
                    )}
                  >
                    <span className="flex-1">{c}</span>
                    {bonne && (
                      <span className="grid size-9 place-items-center rounded-full bg-hc-paper text-hc-ink">
                        <Check className="size-5" aria-hidden />
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
          <div className={'mt-6 flex min-h-hc-session-action items-center justify-between gap-6'} aria-live="polite">
            {choisi !== null && (
              <>
                <p className={cn(entree, 'text-hc-session-body')}>
                  {choisi === q.bonne ? 'Oui, bravo.' : `C'était : ${q.choix[q.bonne]}.`}
                </p>
                <button
                  type="button"
                  className={cn(entree, action, 'bg-hc-ink text-hc-paper shadow-hc-action')}
                  onClick={() => {
                    if (derniere) return go('s-fin')
                    setN(n + 1)
                    setChoisi(null)
                  }}
                >
                  {derniere ? 'Terminer' : 'Suivante'}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export function Fin({ go }: { go: Go }) {
  const [envoye, setEnvoye] = useState(false)
  useEffect(() => {
    if (!envoye) return
    const t = setTimeout(() => go('s-repos'), 1800)
    return () => clearTimeout(t)
  }, [envoye, go])

  return (
    <div className="grid h-full content-center justify-items-center gap-8 text-center">
      <Anneaux>
        <Avatar nom={PROCHE.nom} couleur="bg-hc-avatar-peach" taille="size-40 text-6xl" />
      </Anneaux>
      <h1 className={cn(titre, 'max-w-3xl text-hc-question')} aria-live="polite">
        {envoye ? `${PROCHE.nom} va recevoir votre bisou.` : `Merci ${PATIENT.nom}. Voulez-vous envoyer un bisou à ${PROCHE.nom} ?`}
      </h1>
      {!envoye && (
        <div className="flex gap-4">
          <button type="button" className={cn(action, 'bg-hc-ink text-hc-paper shadow-hc-action')} onClick={() => setEnvoye(true)}>
            <Heart className="size-7" aria-hidden /> Envoyer un bisou
          </button>
          <button type="button" className={cn(action, 'bg-hc-paper text-hc-ink')} onClick={() => go('s-repos')}>
            Pas maintenant
          </button>
        </div>
      )}
    </div>
  )
}
