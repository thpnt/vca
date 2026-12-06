# Hippocampe · Guide de design

## Mémoire · espace famille

Les sept écrans de référence sont exportés en 4320 × 2700 et composés sur un bureau de 1440 × 900. Le fond peint occupe le haut de page et se dissout dans le crème. Le rail reste à 24 px du bord. Les photos gardent leurs couleurs et leur netteté. Les contrôles se détachent des photos par une surface unie.

| Token CSS | Valeur | Usage |
| --- | --- | --- |
| `--page` | `#F2EEE6` | Fond sous la peinture |
| `--card` | `#F9F7F3` | Rail, carte de contenu |
| `--pill` | `#EDE8DF` | Filtre et choix au repos |
| `--ink` | `#1E1A1D` | Titres et texte principal |
| `--secondary` | `#5E585C` | Texte d’accompagnement |
| `--tertiary` | `#8A8388` | Métadonnées |
| `--action` | `#2E0E2A` | Action principale et sélection |
| `--gold` | `#E2C88E` | Accent chaud |
| `--display` | Outfit | Titres, citations et grands résultats |
| `--body` | Be Vietnam Pro Light et Regular | Lecture et commandes |
| `--rail` / `--gap` | 248 / 24 px | Navigation et gouttières |
| `--feature-radius` / `--round` | 26 / 14 px | Cartes d’accueil et cartes compactes |
| `--shadow` | Décalage 22 px, flou 42 px, opacité 6 % | Relief des cartes |

L’accueil organise les informations autour de la dernière photo. La bibliothèque emploie trois colonnes de tirages. Les écrans de création conservent l’aperçu à gauche pendant le choix des réponses, de la voix et du créneau. Le cercle familial utilise les portraits comme sélecteurs du profil latéral.

La feuille de style et les tokens sont partagés entre les écrans de la famille et de la tablette. [Styles Mémoire](frontend/src/styles/memoire.css)

## Mémoire · tablette de Jeanne

Les cinq vues Mamie utilisent les mêmes couleurs, le même fond peint et les mêmes familles typographiques que le bureau. Les exports de 3540 × 2460 correspondent à un cadre paysage de 1180 × 820. La date et l’heure du repos sont celles de la maquette.

| Token tablette | Taille à 1180 × 820 | Usage |
| --- | --- | --- |
| `--title` | 96 px | Salutation et fin de séance |
| `--question` | 56 px | Invitation de Léa et question |
| `--copy` | 30 px | Date, légende, sous-titres et texte secondaire |
| `--control` | 30 px | Libellé de bouton |
| `--control-height` | 96 px | Action principale |
| `--photo-radius` | 14,4 px | Cadre du tirage au repos |

Au repos, le tirage ouvre le souvenir reçu. Les anneaux blancs signalent l’arrivée de Léa. Pendant la lecture, la photo couvre la tablette et le sous-titre reste en bas. La question place le tirage carré à gauche et trois réponses empilées à droite. En fin de séance, Jeanne peut envoyer un bisou ou revenir au repos. [Styles tablette](frontend/src/styles/seance.css)

## Connexion aux données

Les routes authentifiées utilisent les souvenirs, films, profils vocaux, membres, messages et séances du patient sélectionné. Les images de famille fournies comme exemples et les séries de données fictives restent réservées à la démonstration. La bibliothèque et le calendrier utilisent les séances d’exercice enregistrées comme mesure d’ouverture.

| Écran | Fonction disponible | Donnée ou opération manquante |
| --- | --- | --- |
| Planning et séances | Publication immédiate, historique hebdomadaire | Créneaux futurs, récurrence, accompagnement, notifications, accusé de réception sur tablette |
| Questions | Lecture des questions et de la bonne réponse générées | Modification des questions, réponses et répliques après génération |
| Suivi | Scores, durée, temps de réponse et réponses par séance | Type de question, recours à un indice, libellé de la question dans l’historique |
| Cercle familial | Rattachement par email d’un compte existant, création de profils vocaux avec consentement | Invitation par email, photos de profil, lien de parenté, surnom, traits de voix et audio de démonstration du profil |
| Film et messages | Film généré, titre, narrateur, lecture des messages audio | Sous-titres horodatés et transcription des messages |
| Voix du film | Sélection avant la génération | Remplacement de la narration sur un film déjà généré |

Les maquettes restent consultables sur la route de développement `/prototype/ecrans`. Les routes applicatives démarrent sur `/family` ou `/patient` selon le rôle du compte.
