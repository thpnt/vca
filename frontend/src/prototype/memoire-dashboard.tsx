import { useState } from 'react'
import { photo as asset, type Go } from './donnees'
import type { Booking } from './memoire-creation'
import { Action, Detail, Player, Screen, Tabs } from './memoire'

const weekdays = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche']
export function Sessions({ go, booking }: { go: Go; booking?: Booking }) {
  const [week, move] = useState(booking ? 1 : 0),
    [sent, send] = useState(false),
    [mode, setMode] = useState(0)
  const date = (i: number) => new Date(2026, 10, 30 + week * 7 + i)
  const stamp = (i: number) => date(i).toLocaleDateString('fr-FR', { month: 'long', day: 'numeric' })
  const titles = ['', 'Mamie et Léa', '', 'Le fou rire d’Inès', 'Chez Mamie, Noël 2019', '', 'Wimereux, été 2003']
  return (
    <Screen
      go={go}
      section="seances"
      title="Les séances"
      lead="Mamie Jeanne regarde ses souvenirs l’après-midi, quand elle est reposée."
      actions={<Action onClick={() => go('f-planning')}>＋ Programmer une séance</Action>}
    >
      <div className="mm-sessions">
        <article className="mm-card mm-week">
          <div className="mm-row">
            Du {stamp(0)} au {stamp(6)}
            <div>
              {[-1, 1].map((n) => (
                <button
                  key={n}
                  aria-label={n < 0 ? 'Semaine précédente' : 'Semaine suivante'}
                  onClick={() => move(week + n)}
                >
                  {n < 0 ? '‹' : '›'}
                </button>
              ))}
            </div>
          </div>
          {weekdays.map((d, i) => {
            const scheduled = week === 1 && booking?.day === i
            const title = scheduled ? 'Chez Mamie, Noël 2019' : week === 0 ? titles[i] : ''
            return (
              <div key={d} className={'mm-dayrow ' + (week === 0 && i === 5 ? 'today' : '')}>
                <strong>{date(i).getDate()}</strong>
                <small>{d}</small>
                {title ? (
                  <div className={'mm-entry ' + (i === 6 || scheduled ? 'warm' : '')}>
                    <small>16 h</small>
                    {title}
                    <small>
                      {scheduled
                        ? 'Raconté par ' + booking?.voice
                        : [
                            '',
                            'Reconnu seule',
                            '',
                            'Reconnu avec un indice',
                            '2 questions sur 3',
                            '',
                            'Programmé, raconté par Tom',
                          ][i]}
                    </small>
                  </div>
                ) : (
                  <small>{week === 0 && i === 5 ? 'Aujourd’hui, pas de séance' : 'Pas de séance'}</small>
                )}
              </div>
            )
          })}
        </article>
        <section>
          <article className="mm-card">
            <h4>Envoyer maintenant</h4>
            <div className="mm-send">
              <img src={asset('naissance')} alt="" />{' '}
              <div>
                La naissance de Tom<small>Raconté par Tom</small>
              </div>
            </div>
            <p>Sa tablette sonnera tout de suite.</p>
            <Action onClick={() => send(true)}>{sent ? 'Envoyé à Mamie' : 'Envoyer à Mamie'}</Action>
          </article>
          <article className="mm-card">
            <h4>Rythme des séances</h4>
            {['3 fois par semaine, à 16 h', 'Mode accompagné'].map((s, i) => (
              <button className="mm-mode" aria-pressed={i === mode} key={s} onClick={() => setMode(i)}>
                <b>{i === mode ? '✔' : '○'}</b>
                <div>
                  {s}
                  <small>{['Mardi, jeudi et dimanche.', 'Un soignant lance la séance et note sa réaction.'][i]}</small>
                </div>
              </button>
            ))}
            <small>♧　Rien n’est envoyé entre 20 h et 9 h.</small>
          </article>
        </section>
      </div>
    </Screen>
  )
}

const series = [
  [87, 90, 84, 87, 82, 84, 80, 82],
  [74, 67, 71, 60, 63, 58, 60, 55],
  [40, 33, 36, 26, 30, 20, 22, 17],
]
export function Tracking({ go }: { go: Go }) {
  const [range, set] = useState('8 semaines')
  const labels =
    range === '4 semaines'
      ? ['9 nov.', '16 nov.', '23 nov.', '30 nov.']
      : range === '1 an'
        ? ['Jan.', 'Avr.', 'Juil.', 'Oct.', 'Déc.']
        : ['12 oct.', '26 oct.', '9 nov.', '23 nov.', '30 nov.']
  const names = ['Personnes', 'Lieux', 'Dates']
  return (
    <Screen
      go={go}
      section="suivi"
      title="Le suivi"
      lead={'Les réponses de Mamie Jeanne sur ' + range + ', par type de question.'}
      actions={
        <Action secondary onClick={() => window.print()}>
          Exporter en PDF
        </Action>
      }
    >
      <Tabs selected={range} values={['4 semaines', '8 semaines', '1 an']} set={set} />
      <div className="mm-tracking">
        <article className="mm-card">
          <h4>Questions reconnues, par type</h4>
          <div className="mm-legend">
            {names.map((n, i) => (
              <span key={n} style={{ '--series': 'var(--series-' + i + ')' } as React.CSSProperties}>
                {n}
              </span>
            ))}
          </div>
          <svg
            viewBox="0 0 640 350"
            role="img"
            aria-label="Derniers résultats : personnes 82 %, lieux 55 %, dates 17 %"
          >
            {[100, 50, 0].map((v, i) => (
              <g key={v}>
                <text x="0" y={22 + i * 148}>
                  {v} %
                </text>
                <path d={'M36 ' + (18 + i * 148) + 'h506'} stroke="currentColor" fill="none" />
              </g>
            ))}
            {series.map((values, i) => {
              const data =
                range === '4 semaines'
                  ? values.slice(-4)
                  : range === '1 an'
                    ? [values[4] - 14, values[3] - 10, ...values]
                    : values
              const points = data.map((v, j) => [36 + (j * 506) / (data.length - 1), 314 - v * 2.96])
              const y = points.at(-1)![1]
              return (
                <g key={i}>
                  <polyline
                    stroke={'var(--series-' + i + ')'}
                    strokeWidth="2"
                    fill="none"
                    points={points.map((p) => p.join(',')).join(' ')}
                  />
                  <circle cx="542" cy={y} r="5" fill={'var(--series-' + i + ')'} stroke="white" />
                  <text x="553" y={y + 5}>
                    {names[i]}　{values[7]} %
                  </text>
                </g>
              )
            })}
            {labels.map((l, i) => (
              <text key={l} x={36 + (i * 506) / (labels.length - 1)} y="336" textAnchor="middle">
                {l}
              </text>
            ))}
          </svg>
          <small>Ces repères aident la famille. Ils ne remplacent pas l’avis d’un médecin.</small>
        </article>
        <article className="mm-card">
          <h4>Séance du vendredi 4 décembre</h4>
          <small>Chez Mamie, Noël 2019, 6 minutes</small>
          {['Qui est à côté de toi ?', 'C’était quelle fête ?', 'Tu te souviens de ce qui nous faisait rire ?'].map(
            (q, i) => (
              <div className="mm-result" key={q}>
                {q}
                <span className="mm-chip">{['Avec un indice', 'Seule', 'Pas aujourd’hui'][i]}</span>
              </div>
            ),
          )}
        </article>
      </div>
    </Screen>
  )
}
const family = [
  ['Marc', 'marc', 'Son fils', 24, 6],
  ['Selma', 'selma', 'Sa fille', 86, 11],
  ['Tom', 'tom', 'Petit-fils', 4, 60],
  ['Léa', 'lea', 'Petite-fille', 99, 64],
  ['Inès', 'ines', 'Petite-fille', 51, 99],
] as const
export function Circle({ go }: { go: Go }) {
  const [member, set] = useState(3),
    [modal, open] = useState(''),
    [notice, notify] = useState('')
  const [name, photo, relation] = family[member]
  return (
    <Screen
      go={go}
      section="proches"
      title="Le cercle de Mamie"
      lead="9 proches autour de Jeanne. 6 voix sont prêtes à raconter ses souvenirs."
      actions={<Action onClick={() => open('Inviter un proche')}>＋ Inviter un proche</Action>}
    >
      <div className="mm-family">
        <div className="mm-orbit">
          <div className="mm-center">
            <img src={asset('jeanne')} alt="" />
            <h2>Jeanne</h2>
            <small>Mamie</small>
          </div>
          {family.map(([n, p, r, x, y], i) => (
            <button style={{ left: x + '%', top: y + '%' }} key={n} aria-pressed={member === i} onClick={() => set(i)}>
              <img src={asset(p)} alt="" />
              <span>
                {n}
                <small>{r}</small>
                <b>{i === 2 ? '♧ sa voix' : 'ıılıı'}</b>
              </span>
            </button>
          ))}
        </div>
        <article className="mm-card mm-profile">
          <div className="mm-person">
            <img src={asset(photo)} alt="" />
            <div>
              <h2>{name}</h2>
              <small>
                {relation}
                {member === 3 ? ', 24 ans, à Lille' : ''}
              </small>
            </div>
          </div>
          <small>Comment Mamie l’appelle</small>
          <h3>« {member === 3 ? 'ma puce' : name} »</h3>
          <small>Sa voix</small>
          <Player speech={'Bonjour Mamie, c’est ' + name} duration="3:00" />
          <small>3 minutes enregistrées le 2 décembre</small>
          <div className="mm-tags">
            {['Douce', 'Rieuse', 'Parle vite', 'Accent du Nord', 'Rit avant de parler'].map((t) => (
              <span className="mm-chip" key={t}>
                {t}
              </span>
            ))}
          </div>
          <Action onClick={() => open('Réenregistrer sa voix')}>＋ Réenregistrer sa voix</Action>
        </article>
      </div>
      {modal && (
        <Detail title={modal} close={() => open('')}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              notify(modal === 'Inviter un proche' ? 'Invitation préparée' : 'Exemple de voix validé')
              open('')
            }}
          >
            <h2>{modal}</h2>
            {modal === 'Inviter un proche' ? (
              <input autoFocus type="email" placeholder="Adresse e-mail" aria-label="Adresse e-mail" required />
            ) : (
              <div>
                Exemple de voix de {name} <Player speech={'Bonjour Mamie, c’est ' + name} />
              </div>
            )}
            <button type="button" onClick={() => open('')}>
              Annuler
            </button>
            <button>Valider</button>
          </form>
        </Detail>
      )}
      {notice && <p role="status">{notice}</p>}
    </Screen>
  )
}
