// PROTOTYPE, jetable : carte des écrans du parcours principal avec le design system Hippocampe.
// Tous les écrans sont sur /prototype/ecrans et on passe de l'un à l'autre avec ?ecran= (flèches ← → ou barre du bas).
// Les données sont fictives (prototype/donnees.ts). Aucune donnée n'est enregistrée et la route n'existe pas en production.
import { createFileRoute, notFound } from '@tanstack/react-router'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { type ReactNode, useCallback, useEffect, useState } from 'react'
import { cn, type Go } from '@/prototype/donnees'
import { Apercu, Creer, Generation, verre } from '@/prototype/famille'
import { Tablette } from '@/components/tablette'
import { Fin, Lecture, Questions, Recu, Repos } from '@/prototype/seance'

import { Home, Library } from '@/prototype/memoire'
import { Circle, Sessions, Tracking } from '@/prototype/memoire-dashboard'
import { Creation, type Booking } from '@/prototype/memoire-creation'

export const Route = createFileRoute('/prototype/ecrans')({
  beforeLoad: () => {
    if (import.meta.env.PROD) throw notFound()
  },
  validateSearch: (s: Record<string, unknown>) => ({ ecran: typeof s.ecran === 'string' ? s.ecran : 'f-accueil' }),
  component: Prototype,
})

type Ecran = { cle: string; nom: string; parcours: 'Carte' | 'Famille' | 'Séance'; etats: string; rendu: (go: Go, booking: Booking | undefined, book: (b: Booking) => void) => ReactNode }

const ECRANS: Ecran[] = [
  { cle: 'carte', nom: 'Carte des écrans', parcours: 'Carte', etats: '', rendu: (go) => <Carte go={go} /> },
  { cle: 'f-accueil', nom: 'Accueil', parcours: 'Famille', etats: 'Aucun souvenir encore · dernière séance · message vocal reçu', rendu: (go) => <Home go={go} /> },
  { cle: 'f-creer', nom: 'Créer un souvenir', parcours: 'Famille', etats: 'Vide · photos ajoutées · aucune voix enregistrée · envoi', rendu: (go) => <Creer go={go} /> },
  { cle: 'f-generation', nom: 'Génération en cours', parcours: 'Famille', etats: 'Étapes en cours · échec avec relance', rendu: (go) => <Generation go={go} /> },
  { cle: 'f-apercu', nom: 'Aperçu et envoi', parcours: 'Famille', etats: 'Prêt à envoyer · déjà envoyé', rendu: (go) => <Apercu go={go} /> },
  { cle: 'f-souvenirs', nom: 'Souvenirs', parcours: 'Famille', etats: 'Vide · liste avec statuts', rendu: (go) => <Library go={go} /> },
  { cle: 'f-suivi', nom: 'Suivi', parcours: 'Famille', etats: 'Aucune séance · graphique et historique', rendu: (go) => <Tracking go={go} /> },
  { cle: 'f-proches', nom: 'Proches et voix', parcours: 'Famille', etats: 'Inviter un proche · enregistrer sa voix', rendu: (go) => <Circle go={go} /> },
  { cle: 'f-questions', nom: 'Les questions', parcours: 'Famille', etats: 'Modifier les réponses', rendu: (go, _, book) => <Creation go={go} planning={false} book={book}/> },
  { cle: 'f-planning', nom: 'Planning', parcours: 'Famille', etats: 'Choisir la voix et la séance', rendu: (go, _, book) => <Creation go={go} planning book={book}/> },
  { cle: 'f-seances', nom: 'Les séances', parcours: 'Famille', etats: 'Calendrier hebdomadaire', rendu: (go, booking) => <Sessions go={go} booking={booking}/> },
  { cle: 's-repos', nom: 'Repos', parcours: 'Séance', etats: 'Rien de nouveau', rendu: (go) => <Repos go={go} /> },
  { cle: 's-recu', nom: 'Souvenir reçu', parcours: 'Séance', etats: 'Un nouveau souvenir', rendu: (go) => <Recu go={go} /> },
  { cle: 's-lecture', nom: 'Lecture du souvenir', parcours: 'Séance', etats: 'Film avec sous-titres', rendu: (go) => <Lecture go={go} /> },
  { cle: 's-question', nom: 'Questions', parcours: 'Séance', etats: 'Question · réponse trouvée · réponse montrée', rendu: (go) => <Questions go={go} /> },
  { cle: 's-fin', nom: 'Fin de séance', parcours: 'Séance', etats: 'Bisou envoyé · pas maintenant', rendu: (go) => <Fin go={go} /> },
]

function Prototype() {
  const { ecran } = Route.useSearch()
  const navigate = Route.useNavigate()
  const go = useCallback<Go>((cle) => navigate({ search: { ecran: cle }, replace: true }), [navigate])
  const index = Math.max(0, ECRANS.findIndex((e) => e.cle === ecran))
  const courant = ECRANS[index]
  const [booking, setBooking] = useState<Booking>()
  const reference = ['f-accueil','f-souvenirs','f-seances','f-questions','f-planning','f-suivi','f-proches'].includes(courant.cle)
  useEffect(() => { window.scrollTo(0,0); return () => window.speechSynthesis?.cancel() }, [ecran])
  const page = courant.rendu(go, booking, b => { setBooking(b); go('f-seances') })

  return (
    <>
      {/* key : chaque écran repart de zéro quand on y revient. */}
      <div key={['f-questions','f-planning'].includes(ecran) ? 'creation' : courant.cle}>{courant.parcours === 'Séance' ? <Tablette>{page}</Tablette> : page}</div>
      {reference ? <a href="?ecran=carte" className="sr-only focus:not-sr-only focus:fixed focus:bottom-4 focus:left-4">Carte des écrans</a> : <Selecteur index={index} go={go} />}
    </>
  )
}

function Selecteur({ index, go }: { index: number; go: Go }) {
  const decaler = useCallback((d: number) => go(ECRANS[(index + d + ECRANS.length) % ECRANS.length].cle), [index, go])
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, [contenteditable]')) return
      if (e.key === 'ArrowLeft') decaler(-1)
      if (e.key === 'ArrowRight') decaler(1)
    }
    addEventListener('keydown', touche)
    return () => removeEventListener('keydown', touche)
  }, [decaler])
  const e = ECRANS[index]
  return (
    <div className={cn(e.parcours === 'Séance' && 'sr-only focus-within:not-sr-only', "fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1 rounded-full bg-neutral-950 p-1 font-sans text-sm text-white shadow-xl ring-1 ring-white/10")}>
      <button type="button" aria-label="Écran précédent" onClick={() => decaler(-1)} className="grid size-9 place-items-center rounded-full hover:bg-white/10">
        <ChevronLeft className="size-4" />
      </button>
      <button type="button" onClick={() => go('carte')} className="min-w-64 rounded-full px-3 py-1.5 text-center hover:bg-white/10">
        <span className="text-white/50">{index} / {ECRANS.length - 1} · {e.parcours} ·</span> {e.nom}
      </button>
      <button type="button" aria-label="Écran suivant" onClick={() => decaler(1)} className="grid size-9 place-items-center rounded-full hover:bg-white/10">
        <ChevronRight className="size-4" />
      </button>
    </div>
  )
}

function Noeud({ e, go, fleche }: { e: Ecran; go: Go; fleche: boolean }) {
  return (
    <li className="grid gap-3">
      {fleche && <ArrowRight className="mx-auto size-4 rotate-90 text-hc-muted" aria-hidden />}
      <button type="button" onClick={() => go(e.cle)} className={cn(verre, 'w-full p-4 text-left hover:bg-hc-nav-active focus-visible:outline-2 focus-visible:outline-hc-ink')}>
        <span className="block text-hc-body font-medium">
          {ECRANS.indexOf(e)}. {e.nom}
        </span>
        <span className="mt-1 block text-hc-meta text-hc-muted">{e.etats}</span>
      </button>
    </li>
  )
}

function Colonne({ titre, sousTitre, ecrans, go }: { titre: string; sousTitre: string; ecrans: Ecran[]; go: Go }) {
  return (
    <section>
      <h2 className="font-hc-display text-hc-step tracking-hc-display">{titre}</h2>
      <p className="mt-1 text-hc-body text-hc-muted">{sousTitre}</p>
      <ol className="mt-6 grid gap-3">
        {ecrans.map((e, i) => (
          <Noeud key={e.cle} e={e} go={go} fleche={i > 0} />
        ))}
      </ol>
    </section>
  )
}

function Carte({ go }: { go: Go }) {
  const par = (cles: string[]) => ECRANS.filter((e) => cles.includes(e.cle))
  return (
    <div className="min-h-svh bg-hc-desktop px-10 pt-12 pb-28 font-hc-ui text-hc-ink">
      <div className="mx-auto max-w-6xl">
        <h1 className="font-hc-display text-hc-desktop-title tracking-hc-display">Carte des écrans</h1>
        <p className="mt-3 max-w-3xl text-hc-lead text-hc-muted">
          Parcours principal : un proche crée un souvenir, la génération produit le film et 3 questions, le proche l'envoie, puis le
          patient le regarde et répond. Cliquez un écran ou utilisez ← → pour avancer.
        </p>
        <div className="mt-10 grid grid-cols-3 gap-hc-desktop-gap">
          <Colonne
            titre="1. Créer"
            sousTitre="Famille, sur ordinateur"
            ecrans={par(['f-accueil', 'f-creer', 'f-generation', 'f-apercu','f-questions','f-planning'])}
            go={go}
          />
          <Colonne
            titre="2. Regarder et répondre"
            sousTitre="Patient, sur tablette iPad paysage"
            ecrans={par(['s-recu', 's-lecture', 's-question', 's-fin', 's-repos'])}
            go={go}
          />
          <Colonne
            titre="Autres pages"
            sousTitre="Rail de navigation de la famille"
            ecrans={par(['f-souvenirs', 'f-suivi', 'f-proches','f-seances'])}
            go={go}
          />
        </div>
        <section className={cn(verre, 'mt-10 p-hc-panel')}>
          <h2 className="font-hc-display text-hc-step tracking-hc-display">Questions ouvertes</h2>
          <ul className="mt-4 grid list-disc gap-2 pl-5 text-hc-body">
            <li>Le guide prévoit un écran « Indice » (deux portraits) et un suivi « Avec un indice ». Avec 4 choix et un seul clic, il n'y a pas d'indice. On le retire ou on donne une deuxième chance ?</li>
            <li>Le patient ne voit jamais de score. Seule la famille le voit dans le suivi.</li>
            <li>Le message vocal du patient (« Envoyer un bisou ») apparaît sur l'accueil de la famille. C'est un nouvel élément du modèle à prévoir.</li>
          </ul>
        </section>
      </div>
    </div>
  )
}
