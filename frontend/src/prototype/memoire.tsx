import { useState, useRef, useEffect, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { photo as asset, type Go } from './donnees'

export function Detail({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog ref={ref} aria-label={title} className="mm-dialog" onCancel={close}>
      {children}
    </dialog>
  )
}

const sections = {
  accueil: 'Accueil',
  souvenirs: 'Souvenirs',
  seances: 'Séances',
  suivi: 'Suivi',
  proches: 'Cercle familial',
}

export function Action({
  children,
  onClick,
  secondary = false,
}: {
  children: ReactNode
  onClick: () => void
  secondary?: boolean
}) {
  return (
    <Button className={'mm-action' + (secondary ? ' secondary' : '')} onClick={onClick}>
      {children}
    </Button>
  )
}

export function Screen({
  go,
  section,
  title,
  lead,
  actions,
  children,
  date,
}: {
  go: Go
  section: keyof typeof sections
  title: ReactNode
  lead?: string
  actions: ReactNode
  children: ReactNode
  date?: boolean
}) {
  return (
    <div className="memoire">
      <aside className="mm-rail">
        <img className="mm-logo" src={asset('logo')} alt="Hippocampe" />
        <nav aria-label="Espace famille">
          {Object.entries(sections).map(([id, label]) => (
            <button key={id} aria-current={section === id ? 'page' : undefined} onClick={() => go('f-' + id)}>
              <img alt="" src={'/memoire/icon-' + id + '.png'} />
              {label}
            </button>
          ))}
        </nav>
        <div className="mm-settings">
          <img src="/memoire/icon-reglages.png" alt="" />
          Réglages de Mamie
        </div>
        <div className="mm-account">
          <span>L</span>
          <div>
            Léa<small>Famille de Jeanne</small>
          </div>
        </div>
      </aside>
      <section className="mm-main">
        <header>
          {date && <small>Samedi 5 décembre</small>}
          <h1>{title}</h1>
          {lead && <p>{lead}</p>}
          <div className="mm-actions">{actions}</div>
        </header>
        {children}
      </section>
    </div>
  )
}

export function Wave({ duration = '0:12', playing = false }: { duration?: string; playing?: boolean }) {
  return (
    <span className="mm-wave" aria-hidden="true">
      {Array.from({ length: 32 }, (_, i) => (
        <i
          key={i}
          style={{
            height: 5 + Math.abs(Math.sin(i * 7.7) * Math.cos(i * 0.47)) * 24,
            opacity: playing || i < 12 ? 1 : 0.24,
          }}
        />
      ))}
      <small>{duration}</small>
    </span>
  )
}
export function Player({
  speech,
  duration,
  compact = false,
}: {
  speech: string
  duration?: string
  compact?: boolean
}) {
  const [active, setActive] = useState(false)
  function play() {
    window.speechSynthesis?.cancel()
    if (active || !window.speechSynthesis) {
      setActive(false)
      return
    }
    const line = new SpeechSynthesisUtterance(speech)
    line.lang = 'fr-FR'
    line.onend = line.onerror = () => setActive(false)
    setActive(true)
    window.speechSynthesis.speak(line)
  }
  return (
    <button
      className={compact ? 'mm-preview-play' : 'mm-player'}
      aria-label={active ? 'Arrêter la lecture' : 'Écouter le message'}
      onClick={play}
    >
      <b>{active ? 'Ⅱ' : '▶'}</b>
      {!compact && <Wave playing={active} duration={duration} />}
    </button>
  )
}

const create = (go: Go) => <Action onClick={() => go('f-questions')}>＋ Créer un souvenir</Action>
export function Home({ go }: { go: Go }) {
  return (
    <Screen
      go={go}
      section="accueil"
      date
      title={
        <>
          Bonjour <em>Léa.</em>
        </>
      }
      lead="Mamie Jeanne a regardé ton souvenir hier à 16 h 02."
      actions={create(go)}
    >
      <div className="mm-home">
        <article className="mm-card mm-last">
          <div className="mm-row">
            Dernière séance <small>Hier, 16 h 02</small>
          </div>
          <button className="mm-film" aria-label="Lire Chez Mamie, Noël 2019" onClick={() => go('s-lecture')}>
            <img src={asset('noel')} alt="Trois générations réunies chez Mamie" />
            <b>▶</b>
          </button>
          <h3>Chez Mamie, Noël 2019</h3>
          <div className="mm-score">
            <strong>2 sur 3</strong>
            <small>
              questions reconnues.
              <br />
              Elle t’a reconnue après un indice.
            </small>
            <button onClick={() => go('f-suivi')}>Voir la séance</button>
          </div>
        </article>
        <article className="mm-card mm-message">
          Son message<small>Hier, 16 h 05</small>
          <blockquote>« On a tellement ri ce soir-là. Bisous ma Léa. »</blockquote>
          <Player speech="On a tellement ri ce soir-là. Bisous ma Léa." />
        </article>
        <button className="mm-next" onClick={() => go('f-seances')}>
          <small>Prochain souvenir</small>
          <h2>Demain, 16 h</h2>
          <small>Wimereux, été 2003, raconté par Tom</small>
        </button>
      </div>
    </Screen>
  )
}

const memories = [
  ['noel', 'Chez Mamie, Noël 2019', 'Raconté par Léa, ajouté aujourd’hui', 'Programmés', 'Programmé lundi'],
  ['mariage', 'Le mariage, juin 1968', 'Raconté par Papa, envoyé le 28 novembre', 'Regardés'],
  ['anniversaire', 'Anniversaire de mamie, 2004', 'Raconté par Léa, envoyé le 21 novembre', 'Regardés'],
  ['enfance', 'Mamie à 7 ans, plage de Wimereux', 'Raconté par Tom', 'Regardés', 'Regardé 2 fois'],
  ['naissance', 'La naissance de Tom', 'Raconté par Papa, envoyé le 14 novembre', 'Regardés'],
  ['potager', 'Le potager avec Léa', 'Ajoute une histoire pour continuer', 'Brouillons'],
]
export function Library({ go }: { go: Go }) {
  const [filter, set] = useState('Tous'),
    [item, select] = useState<string[]>()
  return (
    <Screen
      go={go}
      section="souvenirs"
      title="Vos souvenirs"
      lead="6 souvenirs, dont 4 déjà regardés par Mamie."
      actions={create(go)}
    >
      <Tabs values={['Tous', 'Regardés', 'Programmés', 'Brouillons']} selected={filter} set={set} />
      <div className="mm-library">
        {memories
          .filter((m) => filter === 'Tous' || m[3] === filter)
          .map((m) => (
            <button className="mm-card" key={m[0]} onClick={() => select(m)}>
              <img src={asset(m[0])} alt="" />
              {m[4] && <span className={'mm-chip ' + (m[0] === 'enfance' ? 'on' : '')}>{m[4]}</span>}
              <h4>{m[1]}</h4>
              <small>{m[2]}</small>
            </button>
          ))}
      </div>
      {item && (
        <Detail title={item[1]} close={() => select(undefined)}>
          <img src={asset(item[0])} alt={item[1]} />
          <h2>{item[1]}</h2>
          <p>{item[2]}</p>
          <Action onClick={() => select(undefined)}>Fermer</Action>
        </Detail>
      )}
    </Screen>
  )
}
export function Tabs({ values, selected, set }: { values: string[]; selected: string; set: (v: string) => void }) {
  return (
    <div className="mm-tabs">
      {values.map((v) => (
        <button
          key={v}
          className={'mm-chip ' + (v === selected ? 'on' : '')}
          aria-pressed={v === selected}
          onClick={() => set(v)}
        >
          {v}
        </button>
      ))}
    </div>
  )
}
