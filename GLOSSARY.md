# Réminiscence

Plateforme de stimulation cognitive et de réminiscence pour des personnes atteintes de la maladie d'Alzheimer, construite à partir de souvenirs personnels déposés par leurs proches.

## Personnes

**Patient** :
Personne accompagnée, destinataire des souvenirs et des exercices. Dispose de son propre compte.
_Avoid_ : Utilisateur final, bénéficiaire

**Proche** :
Membre de la famille rattaché à un patient, qui crée les souvenirs et peut prêter sa voix.
_Avoid_ : Famille (désigne l'espace, pas la personne), aidant, contributeur

**Membre** :
Lien entre un compte et un patient, qui porte le rôle (patient ou proche) de ce compte vis-à-vis de ce patient.
_Avoid_ : Accès, permission

## Voix

**Profil vocal** :
Voix clonée d'un proche, accompagnée de son consentement, utilisable pour narrer les souvenirs de tous les patients auxquels ce proche est rattaché.
_Avoid_ : Voix, clone

## Souvenirs

**Souvenir** :
Ensemble formé par les photographies et la description d'un proche, et par tout ce qui en est généré (film et exercice).
_Avoid_ : Memory, contenu, story

**Description** :
Texte écrit par le proche qui raconte le souvenir, seule source de faits du script narratif.
_Avoid_ : Transcription, message, mémo

**Script narratif** :
Texte qui restitue le souvenir, fidèle à la description et aux photos, lu avec la voix du profil vocal choisi.
_Avoid_ : Narration (désigne l'audio), histoire

**Film** :
Vidéo finale assemblée à partir des animations, de la narration audio et de l'ambiance.
_Avoid_ : Vidéo finale, montage

**Publication** :
Acte par lequel un proche rend un souvenir prêt visible par le patient.
_Avoid_ : Validation, partage

## Génération

**Génération** :
Exécution asynchrone de l'ensemble des étapes qui produisent le film et l'exercice d'un souvenir.
_Avoid_ : Pipeline (terme technique), traitement

**Étape** :
Unité de génération dont les entrées et la sortie sont définies (narration, animation, synthèse vocale, ambiance, exercice, assemblage).
_Avoid_ : Tâche, step

## Exercices

**Exercice** :
Version figée d'un QCM portant exclusivement sur le contenu d'un souvenir.
_Avoid_ : Quiz, jeu, test

**Session d'exercice** :
Tentative unique d'un patient sur une version d'exercice, avec ses réponses, ses temps et son issue (terminée ou abandonnée).
_Avoid_ : Partie, résultat
