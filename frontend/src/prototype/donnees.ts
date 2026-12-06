// PROTOTYPE, jetable : données fictives pour /prototype/ecrans. Aucun appel au backend.

export type Go = (ecran: string) => void

export const photo = (name: string) => '/memoire/' + name + '.webp'

export const PROCHE = { nom: 'Léa', lien: 'votre fille' }
export const PATIENT = { nom: 'Jeanne' }

export const SOUVENIR = {
  titre: 'Chez Mamie, Noël 2019',
  photos: ['noel'],
  description: 'À Noël, nous étions tous réunis chez Mamie. Elle avait préparé sa bûche au chocolat. Léa a pris la photo après le dessert.',
  narration: [
    'Tu te souviens de ce soir-là, Mamie ? On riait tellement.',
    'Nous étions réunis chez toi pour Noël.',
    'Tout le monde a repris de ta bûche au chocolat.',
  ],
  questions: [
    { texte: 'Qu’est-ce que tu avais préparé pour le dessert ?', choix: ['Une bûche au chocolat', 'Une tarte aux pommes', 'Des crêpes'], bonne: 0 },
    { texte: 'Quelle fête célébrions-nous ?', choix: ['Un mariage', 'Noël', 'Un anniversaire'], bonne: 1 },
    { texte: 'Qui a pris la photo ?', choix: ['Tom', 'Marc', 'Léa'], bonne: 2 },
  ],
}

export const ETAPES = [
  'Écriture du script',
  'Animation des photos',
  'Lecture du script avec la voix de Léa',
  'Ambiance sonore',
  "Création de l'exercice",
  'Assemblage du film',
]

// Simple concaténation : le `cn` du projet fusionne les classes Tailwind et confond `text-hc-<taille>` avec `text-hc-<couleur>`.
export const cn = (...classes: (string | false | undefined)[]) => classes.filter(Boolean).join(' ')
