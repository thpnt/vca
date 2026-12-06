// Parcours fictif de Jeanne, sur la route du prototype.
import { Heart, Play, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useState } from 'react'
import { type Go, photo, SOUVENIR } from './donnees'

function Portrait() {
  return <img className="mamie-portrait" src={photo('lea-seance')} alt="Léa" />
}

export function Repos({ go }: { go: Go }) {
  return (
    <div className="mamie-rest">
      <div>
        <p>Samedi 5 décembre</p>
        <h1>
          Bonjour
          <br />
          Jeanne.
        </h1>
        <p>Il est 16 h 02. C’est l’après-midi.</p>
      </div>
      <button className="mamie-print" onClick={() => go('s-recu')} aria-label="Ouvrir le souvenir de Léa, Noël 2019">
        <img src={photo('noel')} alt="Jeanne entourée de ses petites-filles" />
        <span>Noël 2019, avec Léa et Inès</span>
      </button>
    </div>
  )
}

export function Recu({ go }: { go: Go }) {
  return (
    <div className="mamie-received">
      <div className="mamie-rings">
        <Portrait />
      </div>
      <h1>
        Léa t’a envoyé un <em>souvenir.</em>
      </h1>
      <p>Elle pense à toi.</p>
      <button className="mamie-action" onClick={() => go('s-lecture')}>
        <Play aria-hidden fill="currentColor" />
        Regarder
      </button>
    </div>
  )
}

export function Lecture({ go }: { go: Go }) {
  const [line, setLine] = useState(0)
  const [sound, setSound] = useState(true)
  const caption = SOUVENIR.narration[line]
  useEffect(() => {
    // Le diaporama avance aussi sur les tablettes sans voix française installée.
    const timer = window.setTimeout(
      () => (line + 1 < SOUVENIR.narration.length ? setLine(line + 1) : go('s-question')),
      4800,
    )
    return () => window.clearTimeout(timer)
  }, [line, go])
  useEffect(() => {
    if (!sound || !window.speechSynthesis) return
    const utterance = new SpeechSynthesisUtterance(caption)
    utterance.lang = 'fr-FR'
    window.speechSynthesis.speak(utterance)
    return () => window.speechSynthesis.cancel()
  }, [caption, sound])
  return (
    <div className="mamie-film">
      <img src={photo('noel')} alt="Jeanne, Léa et Inès ensemble à Noël" />
      <div className="mamie-caption">
        <button onClick={() => setSound(!sound)} aria-pressed={sound} aria-label="Voix de Léa">
          {sound ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />} Léa
        </button>
        <p>« {caption} »</p>
      </div>
    </div>
  )
}

export function Questions({ go }: { go: Go }) {
  const [index, setIndex] = useState(0)
  const [answer, setAnswer] = useState<number>()
  const q = SOUVENIR.questions[index]
  function next() {
    if (index === SOUVENIR.questions.length - 1) go('s-fin')
    else {
      setIndex(index + 1)
      setAnswer(undefined)
    }
  }
  return (
    <div className="mamie-question">
      <div className="mamie-question-photo">
        <img src={photo('noel')} alt={SOUVENIR.titre} />
      </div>
      <div className="mamie-prompt">
        <div className="mamie-byline">
          <Portrait />
          <span>Léa te demande :</span>
        </div>
        <h1 aria-live="polite">{q.texte}</h1>
        {answer === undefined ? (
          <div className="mamie-options">
            {q.choix.map((text, i) => (
              <button className="mamie-action light" key={text} onClick={() => setAnswer(i)}>
                {text}
              </button>
            ))}
          </div>
        ) : (
          <div className="mamie-feedback">
            <p role="status">{answer === q.bonne ? 'Oui, c’est ça !' : 'C’était : ' + q.choix[q.bonne] + '.'}</p>
            <button className="mamie-action" onClick={next}>
              {index === SOUVENIR.questions.length - 1 ? 'Terminer' : 'Continuer'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export function Fin({ go }: { go: Go }) {
  const [sent, setSent] = useState(false)
  useEffect(() => {
    if (!sent) return
    const timer = window.setTimeout(() => go('s-repos'), 1800)
    return () => window.clearTimeout(timer)
  }, [sent, go])
  return (
    <div className="mamie-end">
      <Portrait />
      <h1 aria-live="polite">{sent ? 'Bisou envoyé.' : 'Léa sera contente.'}</h1>
      {!sent && (
        <>
          <p>Tu veux lui envoyer un bisou ?</p>
          <div className="mamie-end-actions">
            <button className="mamie-action" onClick={() => setSent(true)}>
              <Heart aria-hidden fill="currentColor" /> Envoyer un bisou
            </button>
            <button className="mamie-action light" onClick={() => go('s-repos')}>
              Pas maintenant
            </button>
          </div>
        </>
      )}
    </div>
  )
}
