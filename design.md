# Hippocampe · Guide de design

La photo de famille est le point d’entrée. Sur l’accueil, elle prend plus de place que la navigation. Pendant une séance, elle reste visible à côté de la question. Au moment de regarder le souvenir, elle occupe tout l’écran et les paroles du proche viennent se poser dessus.

## Références et échelle

| Parcours | Références fournies | Cadre de travail |
| --- | --- | --- |
| Famille, téléphone | Accueil, La photo, La voix, Aperçu, Questions, Envoi, Suivi | 393 × 852 |
| Famille, bureau | Accueil — desktop (verre) | 1440 × 900 |
| Séance de Jeanne, tablette paysage | Repos, Souvenir reçu, Lecture du souvenir, Question, Indice, Révélation, Fin de séance | 1180 × 820 |

Les cadres correspondent aux PNG divisés par trois. Ils guident la composition sans imposer de dimensions fixes au navigateur. Les aplats de couleur ont été échantillonnés dans les exports. Les tailles, les polices et les effets de verre sont des équivalents de mise en œuvre estimés à partir des images.

## Couleur et matière

| Rôle | Token de couleur (préfixe Tailwind omis) | Usage |
| --- | --- | --- |
| Fond crème et lumière miel | `hc-canvas`, `hc-sun`, `hc-sun-soft` | Le miel éclaire le haut gauche. Un second halo occupe le bas droit sur tablette et bureau. |
| Encre et texte secondaire | `hc-ink`, `hc-muted` | L’encre porte titres, valeurs, pictogrammes et actions principales. Le brun grisé porte dates, légendes et aides. |
| Papier et verre | `hc-paper`, `hc-glass`, `hc-glass-edge`, `hc-nav-active` | Papier pour un choix sélectionné ou une action secondaire. Verre et filet lumineux pour cartes et navigation. |
| Lecture sur photo | `hc-media-label`, `hc-paper` | Cartouche sombre sous une légende blanche. En plein écran, utiliser le dégradé `bg-hc-caption` derrière les sous-titres. |
| Audio | `hc-ink`, `hc-audio-track` | Diviser la forme d’onde en portion lue et portion restante. Afficher la durée à côté. |
| Avatars | `hc-avatar-peach`, `hc-avatar-sage` | Pêche pour Léa et sauge pour Jeanne dans l’accueil bureau. Associer l’initiale au nom. |
| Suivi | `hc-chart-alone`, `hc-chart-hint`, `hc-chart-missed` | Empiler « Seule », « Avec un indice », « Pas ce jour-là » dans cet ordre du bas vers le haut. Accompagner les barres d’une légende et de valeurs accessibles. |

Utiliser les fonds composés `bg-hc-family`, `bg-hc-desktop` et `bg-hc-session` à l’échelle de l’écran. La lumière se poursuit derrière les cartes. Une carte en verre superpose un fond translucide, une bordure claire de 1 px, un léger flou d’arrière-plan et une ombre chaude. Placer les photos et le texte **dans** cette surface pour les garder nets. Les photos gardent leurs couleurs et leur cadrage naturel, avec priorité aux visages.

## Typographie

Le mot-symbole « Hippocampe. », les salutations, les questions et les grands résultats utilisent une sérif fine, étroite et contrastée. Employer `font-hc-display font-normal tracking-hc-display`. Les sources typographiques originales ne sont pas identifiables avec certitude dans les PNG. Times New Roman sert de substitut système et Geist, déjà chargé par le projet, assure les textes d’interface.

| Style Tailwind | Taille indicative | Usage |
| --- | --- | --- |
| `text-hc-meta` | 13 px | Aide, heure, légende |
| `text-hc-body` / `text-hc-lead` | 16 / 18 px | Commandes, texte courant et introduction Famille |
| `text-hc-step` / `text-hc-title` | 32 / 48 px | Étape de création et salutation mobile |
| `text-hc-desktop-title` | 68 px | Salutation sur bureau |
| `text-hc-session-body` | 28 px | Consigne et explication sur tablette |
| `text-hc-question` / `text-hc-greeting` | 60 / 96 px | Question puis grande salutation de séance |

Les tailles en rem suivent les préférences du navigateur et portent leur propre interligne. Employer la graisse normale pour les grands titres, la graisse moyenne pour les libellés actifs. Laisser les phrases et les boutons s’étendre sur plusieurs lignes si le texte est agrandi.

## Composition des parcours

- **Famille, téléphone.** Aligner titres, cartes et boutons sur une marge de 20 px. L’accueil enchaîne le dernier souvenir, sa réponse audio, « Créer un souvenir » puis le prochain rendez-vous. La barre inférieure réunit cinq destinations avec icône et libellé. Dans la création, la remplacer par une action principale pleine largeur en pied d’écran. Le haut affiche le retour, cinq segments et « n sur 5 ». Garder la dernière réponse du formulaire accessible au défilement.
- **Famille, bureau.** Laisser 24 px autour du rail de navigation en verre, large d’environ 248 px. Le profil de Léa ferme le rail en bas. Aligner la date, le titre et le résumé au-dessus de la grande carte de séance. Placer le bouton de création en haut à droite. Sous l’en-tête, répartir l’espace en deux colonnes proches de 2:1, séparées de 24 px. La réponse vocale et le prochain souvenir occupent la colonne étroite.
- **Séance, tablette.** Au repos, associer la salutation à un tirage photo légendé. À la réception, centrer le portrait du proche dans de fins anneaux, puis l’invitation à regarder. Pour la question et la révélation, la photo du film remonte en bandeau en haut de l’écran ; la question et ses quatre choix (grille 2 × 2) montent en dessous. L’indice présente deux portraits de même taille, chacun nommé et touchable. La révélation entoure le visage sur la photo. La fin de séance recentre le portrait et propose « Envoyer un bisou » et « Pas maintenant ».

## Commandes et états

Le bouton principal est une pilule encre à texte blanc, haute d’environ 54 px sur téléphone et 96 px en séance. Le bouton secondaire est blanc à texte encre. Les boutons de lecture et de micro sont circulaires. Réserver au moins 44 px de cible tactile, y compris autour d’une petite icône. Les icônes de navigation ont un trait simple et le libellé reste visible.

Les choix de voix et d’envoi montrent leur sélection par un fond blanc, un contour encre et un disque coché. Les puces de personnes et d’ambiance utilisent la pilule encre pour la sélection. Employer l’encre pour le contour de focus clavier, avec un décalage visible. Conserver un libellé accessible pour les commandes illustrées. En séance, présenter une consigne à la fois et laisser le temps de répondre. Sur photo, adapter la densité du voile au cadrage pour garder les paroles lisibles.

## Utilisation dans le projet

La [feuille de tokens](frontend/src/styles/hippocampe.css) est importée par le point d’entrée CSS du frontend. Son bloc Tailwind v4 `@theme static` publie également les propriétés personnalisées pour le CSS classique. Ajouter ou ajuster une valeur dans cette feuille. Les espacements intermédiaires suivent la grille Tailwind existante de 4 px (`gap-2`, `gap-3`, `gap-4`). Les mesures propres aux maquettes ont un nom, par exemple `px-hc-gutter`, `gap-hc-desktop-gap` et `min-h-hc-session-action`.

Une carte de souvenir peut employer cette composition Tailwind :

```html
<article class="rounded-hc-card border border-hc-glass-edge bg-hc-glass p-4 text-hc-ink shadow-hc-glass backdrop-blur-hc-glass">
  …
</article>
```

Les mêmes valeurs sont disponibles dans une feuille CSS compilée avec le point d’entrée du frontend :

```css
.souvenir {
  color: var(--color-hc-ink);
  background: var(--color-hc-glass);
  border: 1px solid var(--color-hc-glass-edge);
  border-radius: var(--radius-hc-card);
  box-shadow: var(--shadow-hc-glass);
  backdrop-filter: blur(var(--blur-hc-glass));
}
```
