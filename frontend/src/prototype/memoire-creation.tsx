import { useState } from 'react'
import { Action, Player, Screen } from './memoire'
import { photo as asset, type Go } from './donnees'

const prompts = [
  'Qu’est-ce que tu avais préparé pour le dessert ?',
  'Dans quelle rue habitais-tu ?',
  'Qui a pris la photo ?',
]
const answers = [
  ['Une bûche au chocolat', 'Une tarte aux pommes', 'Des crêpes'],
  ['Rue des Lilas', 'Rue du Bac', 'Rue du Moulin'],
  ['Léa', 'Marc', 'Tom'],
]
const days = ['Lun 7', 'Mar 8', 'Mer 9', 'Jeu 10', 'Ven 11']

export type Booking = { day: number; voice: string }
export function Creation({ go, planning, book }: { go: Go; planning: boolean; book: (b: Booking) => void }) {
  const [voice, setVoice] = useState('Léa'),
    [day, setDay] = useState(0),
    [expanded, expand] = useState(0)
  const [choices, setChoices] = useState(answers),
    [correct, mark] = useState([0, 0, 0])
  const line = 'Tu te souviens de ce soir-là, Mamie ? On riait tellement.'
  return (
    <Screen
      go={go}
      section="souvenirs"
      title="Un nouveau souvenir"
      actions={
        <>
          <Action secondary onClick={() => go(planning ? 'f-questions' : 'f-creer')}>
            {planning ? 'Retour' : 'Refaire'}
          </Action>
          <Action onClick={() => (planning ? book({ day, voice }) : go('f-planning'))}>
            {planning ? 'Ajouter au planning' : 'Continuer'}
          </Action>
        </>
      }
    >
      <div className="mm-steps">
        {['Les photos', 'Ton récit', 'Les questions', 'Planning'].map((l, i) => (
          <button
            key={l}
            className={i === (planning ? 3 : 2) ? 'current' : ''}
            onClick={() => go(['f-creer', 'f-creer', 'f-questions', 'f-planning'][i])}
          >
            <b>{i < (planning ? 3 : 2) ? '✓' : i + 1}</b>
            {l}
          </button>
        ))}
      </div>
      <div className="mm-creation">
        <article className="mm-card mm-preview">
          <div className={'mm-media ' + (planning ? 'wide' : '')}>
            <img src={asset('noel')} alt="Chez Mamie à Noël" />
            {!planning && (
              <>
                <span className="mm-chip">Voix de Léa, rires en fond</span>
                <Player compact speech={line} />
                <small>« {line} »</small>
              </>
            )}
          </div>
          {planning ? (
            <div>
              <h2>Chez Mamie, Noël 2019</h2>
              <p>
                3 questions créées à partir de ton récit.{' '}
                {['Lundi 7', 'Mardi 8', 'Mercredi 9', 'Jeudi 10', 'Vendredi 11'][day]} décembre à 16 h, avec la voix de{' '}
                {voice}.
              </p>
            </div>
          ) : (
            <div className="mm-audio">
              <Player speech={line} />
              <small>12 secondes, lues en boucle</small>
            </div>
          )}
        </article>
        {planning ? (
          <section className="mm-plan">
            <h4>Avec la voix de qui ?</h4>
            <div className="mm-voices">
              {['Léa', 'Marc', 'Hélène'].map((n, i) => (
                <button key={n} aria-pressed={voice === n} onClick={() => setVoice(n)}>
                  <img src={asset(['lea', 'marc', 'selma'][i])} alt="" />
                  {n}
                  <small>{['Toi', 'Son fils', 'Sa fille'][i]}</small>
                  <b>ıılıı</b>
                </button>
              ))}
            </div>
            <small>C’est toi qui as raconté ce souvenir : Mamie l’entendra avec ta voix.</small>
            <h4>Dans quelle séance ?</h4>
            <div className="mm-days">
              {days.map((d, i) => (
                <div key={d}>
                  {d}
                  <button disabled={i % 2 === 1} aria-pressed={day === i} onClick={() => setDay(i)}>
                    {i % 2 === 1 ? (
                      'Pas de séance'
                    ) : (
                      <>
                        16 h{(i === 0 || i === 2) && <img src={asset(i === 0 ? 'noel' : 'mariage')} alt="" />}
                        {['Noël 2019', '', 'Le mariage', '', '• Libre'][i]}
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
            <small>
              Les séances de Mamie : lundi, mercredi et vendredi à 16 h, avec Rosa. Modifiables dans Séances.
            </small>
            <label>
              <input type="checkbox" defaultChecked /> Prévenir la famille quand Mamie aura répondu
            </label>
          </section>
        ) : (
          <section className="mm-editor">
            <h4>Les questions proposées</h4>
            <p>Créées à partir de ton récit, sur ce que la vidéo ne dit pas. Modifie-les si tu veux.</p>
            {prompts.map((q, i) => (
              <article className="mm-card" key={q}>
                {expanded === i ? (
                  <>
                    <small>Question {i + 1}</small>
                    <h4>{q}</h4>
                    <small>Réponses proposées</small>
                    {choices[i].map((answer, j) => (
                      <label key={j}>
                        <input
                          type="radio"
                          name={'correct-' + i}
                          checked={correct[i] === j}
                          onChange={() => mark(correct.map((v, k) => (k === i ? j : v)))}
                        />
                        <input
                          aria-label={'Réponse ' + (j + 1)}
                          value={answer}
                          onChange={(e) =>
                            setChoices(
                              choices.map((row, k) =>
                                k === i ? row.map((v, l) => (l === j ? e.target.value : v)) : row,
                              ),
                            )
                          }
                        />
                        {correct[i] === j && <span>Bonne réponse</span>}
                      </label>
                    ))}
                    <button onClick={() => setChoices(choices.map((r, k) => (k === i ? [...r, ''] : r)))}>
                      + Ajouter une réponse
                    </button>
                    <small>Ce que Léa répond ensuite</small>
                    <p>« Oui, {choices[i][correct[i]]?.toLowerCase()} ! Tout le monde en a repris. »</p>
                    <p>
                      Si elle se trompe : « C’était {choices[i][correct[i]]?.toLowerCase()}, Mamie ! Tout le monde en a
                      repris. »
                    </p>
                  </>
                ) : (
                  <button className="mm-edit" onClick={() => expand(i)}>
                    {q} <span>✎</span>
                    <small>♧　{choices[i].length} réponses proposées</small>
                  </button>
                )}
              </article>
            ))}
          </section>
        )}
      </div>
    </Screen>
  )
}
