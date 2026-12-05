// PROTOTYPE, jetable : données fictives pour /prototype/ecrans. Aucun appel au backend.

export type Go = (ecran: string) => void

// shortcut: photos de remplacement servies par picsum.photos, à remplacer par les vraies photos du souvenir.
export const photo = (seed: string, w = 1200, h = 800) => `https://picsum.photos/seed/${seed}/${w}/${h}`

export const PROCHE = { nom: 'Léa', lien: 'votre fille' }
export const PATIENT = { nom: 'Jeanne' }

export const SOUVENIR = {
  titre: 'Biarritz, été 1978',
  photos: ['biarritz-plage', 'biarritz-phare', 'biarritz-famille'],
  description:
    "C'était l'été 1978 à Biarritz. Maman, papa, Paul et moi passions nos journées sur la Grande Plage. Papa achetait des beignets à l'abricot au vendeur qui criait « chouchous, beignets ! ». Le soir on montait au phare pour voir le coucher de soleil.",
  narration: [
    "Tu te souviens, maman ? C'était l'été 1978, à Biarritz.",
    'Nous passions nos journées sur la Grande Plage, avec papa et Paul.',
    "Papa nous achetait des beignets à l'abricot au vendeur de la plage.",
    'Et le soir, nous montions au phare pour regarder le soleil se coucher.',
  ],
  questions: [
    { texte: 'Dans quelle ville étiez-vous cet été-là ?', choix: ['Biarritz', 'Arcachon', 'Nice', 'Deauville'], bonne: 0 },
    { texte: 'Que vous achetait votre mari sur la plage ?', choix: ['Des glaces', 'Des beignets', 'Des gaufres', 'Des crêpes'], bonne: 1 },
    { texte: 'Où alliez-vous le soir ?', choix: ['Au casino', 'Au port', 'Au phare', 'Au marché'], bonne: 2 },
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

export const BIBLIOTHEQUE = [
  { titre: 'Biarritz, été 1978', statut: 'Prêt à publier', seed: 'biarritz-plage' },
  { titre: 'Le mariage de Paul', statut: 'Publié', seed: 'mariage-paul' },
  { titre: 'Noël rue des Lilas', statut: 'Publié', seed: 'noel-lilas' },
  { titre: 'La 2CV bleue', statut: 'En génération', seed: 'deux-cv' },
  { titre: 'Le jardin de Bordeaux', statut: 'Échec', seed: 'jardin-bordeaux' },
]

// Une barre par semaine : questions trouvées seule, avec un indice, pas ce jour-là.
export const SUIVI = [
  { semaine: '28 oct.', seule: 5, indice: 2, manquee: 2 },
  { semaine: '4 nov.', seule: 6, indice: 1, manquee: 2 },
  { semaine: '11 nov.', seule: 4, indice: 3, manquee: 2 },
  { semaine: '18 nov.', seule: 7, indice: 1, manquee: 1 },
  { semaine: '25 nov.', seule: 6, indice: 2, manquee: 1 },
]

// Simple concaténation : le `cn` du projet fusionne les classes Tailwind et confond `text-hc-<taille>` avec `text-hc-<couleur>`.
export const cn = (...classes: (string | false | undefined)[]) => classes.filter(Boolean).join(' ')
