# Plummo

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Laravel pour les règles et les autorisations, Vue et Inertia pour les interfaces, MySQL pour les données persistantes, Redis et Reverb pour le temps réel. Le jeu reste utilisable par synchronisation HTTP quand Reverb est indisponible.

## Users

Amis et familles réunis dans une même pièce. Un joueur devient chef de partie tout en participant aux jeux. Des administrateurs préparent les contenus.

## Product Purpose

Enchaîner des mini-jeux depuis un salon persistant, avec une télé ou un ordinateur comme écran commun et les téléphones comme manettes.

## Operating Context

Deux appareils sont nécessaires même en solo. Aucun compte joueur : entrée par QR code ou code de salon, puis pseudo et personnalisation du Plummo. Jusqu'à huit joueurs présents. Le chef pilote depuis son téléphone après l'ouverture du grand écran.

## Capabilities and Constraints

La source détaillée des décisions approuvées est [le cadrage métier](docs/metier-plummo.md). Elle fait autorité pour les règles, les scores, les durées et les connexions.

Treize jeux sont disponibles. Quiz, Blind test, Dessin, Phrases, Mini jeux, Bluff et Tribunal côtoient « Qui serait capable de… ? », « Tu me connais vraiment ? », Imposteur Plummo, Téléphone cassé, Le Confessionnal et La Connexion. Le salon propose aussi les formats Grande soirée et Duel express. Le chef règle les manches et peut démarrer par un quiz de cinq questions. Les joueurs connectés confirment leur disponibilité. Le salon conserve les classements et peut avoir un objectif de points. L’administration gère la publication, les imports CSV et Excel, les tags et les packs.

## Brand Commitments

Plummo est le nom de l'application et des personnages. La mascotte fournie et les premières maquettes Figma sont les références existantes. La direction visuelle finale reste à affiner ensemble.

## Evidence on Hand

- [Premières maquettes Figma](https://www.figma.com/design/6kioGGc1qTiFtyAjvsHSqw/Projet-jeu-tel---pc).
- Mascotte fournie dans la conversation, fichier `1-Photo-1.jpg`.
- Cadrage métier validé et vérifications théoriques des barèmes. Aucun résultat d'essai en conditions réelles à ce stade.

## Product Principles

- Rejoindre rapidement sans inscription.
- Enchaîner automatiquement les manches dès que les actions sont terminées.
- Permettre au chef de jouer comme les autres.
- Conserver l'identité et les scores lors des reconnexions.
- Ajouter des contenus sans dupliquer leur gestion entre packs.
